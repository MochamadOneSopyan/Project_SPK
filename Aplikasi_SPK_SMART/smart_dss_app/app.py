from flask import Flask, render_template, request, redirect, url_for, send_file, flash
import pandas as pd
import numpy as np
import io

from core.models import init_db, Project, SessionLocal
from core.engine import SMARTEngine, SMARTInput

app = Flask(__name__)
app.secret_key = "smart_unpam_secret"

# Inisialisasi Database & Engine
init_db()
engine = SMARTEngine()

def to_input(p_data):
    return SMARTInput(
        alternatives=p_data['alternatives'],
        criteria=p_data['criteria'],
        performance=np.array(p_data['performance']),
        weights_raw=np.array(p_data['weights']),
        types=p_data['types'],
        weight_method=p_data.get('weight_method', 'direct')
    )

def summarize(p_data):
    """Peringkat 1 dan cuplikan utilitas untuk daftar kasus. None kalau datanya belum bisa dihitung."""
    try:
        res = engine.calculate(to_input(p_data))
    except (ValueError, IndexError, KeyError, TypeError):
        return None
    top = res['ranking_indices'][0]
    return {
        "top": p_data['alternatives'][top],
        "score": res['final_scores'][top],
        "preview": [row[:8] for row in res['utility_matrix'][:6]],
    }

@app.route('/')
def index():
    with SessionLocal() as db:
        projects = db.query(Project).all()
    summaries = {p.id: summarize(p.data_json) for p in projects}
    return render_template('index.html', projects=projects, summaries=summaries)

@app.route('/materi')
def view_materi():
    return render_template('materi.html')

@app.route('/project/create', methods=['POST'])
def create_project():
    name = request.form.get('name')
    desc = request.form.get('description')
    
    # Template Default Studi Kasus Rekomendasi Beasiswa (SMK/SMA)
    default_data = {
        "criteria": ["Nilai Rapor", "Gaji Orang Tua", "Tanggungan", "Prestasi", "Kehadiran"],
        "types": ["benefit", "cost", "benefit", "benefit", "benefit"],
        "weights": [30.0, 25.0, 20.0, 15.0, 10.0],
        "weight_method": "direct",
        "alternatives": ["Ahmad", "Budi", "Citra"],
        "performance": [
            [80, 100, 80, 80, 100],
            [100, 50, 50, 60, 80],
            [60, 100, 100, 20, 100]
        ]
    }
    
    with SessionLocal() as db:
        if db.query(Project).filter(Project.name == name).first():
            flash("Nama itu sudah dipakai. Pilih nama lain untuk kasus ini.", "danger")
        else:
            new_p = Project(name=name, description=desc, data_json=default_data)
            db.add(new_p)
            db.commit()
            flash("Kasus dibuat.", "success")
            
    return redirect(url_for('index'))

@app.route('/project/<int:id>')
def view_project(id):
    with SessionLocal() as db:
        project = db.query(Project).get(id)
    if not project: 
        flash("Kasus itu tidak ada, mungkin sudah dihapus.", "danger")
        return redirect(url_for('index'))
    return render_template('project.html', project=project, data=project.data_json)

@app.route('/project/<int:id>/update', methods=['POST'])
def update_data(id):
    criteria = request.form.getlist('criteria[]')
    types = request.form.getlist('types[]')
    weights = [float(w) for w in request.form.getlist('weights[]')]
    alternatives = request.form.getlist('alternatives[]')
    weight_method = request.form.get('weight_method', 'direct')
    
    perf_flat = [float(p) for p in request.form.getlist('perf[]')]
    performance = np.array(perf_flat).reshape(len(alternatives), len(criteria)).tolist()
    
    updated_json = {
        "criteria": criteria, 
        "types": types, 
        "weights": weights,
        "weight_method": weight_method,
        "alternatives": alternatives, 
        "performance": performance
    }
    
    with SessionLocal() as db:
        proj = db.query(Project).get(id)
        proj.data_json = updated_json
        db.commit()
        
    if request.form.get('next') == 'hasil':
        return redirect(url_for('calculate_project', id=id))

    flash("Nilai tersimpan.", "success")
    return redirect(url_for('view_project', id=id))

@app.route('/project/<int:id>/upload', methods=['POST'])
def upload_file(id):
    file = request.files.get('file')
    if not file or file.filename == '':
        flash("Pilih file CSV atau Excel dulu.", "danger")
        return redirect(url_for('view_project', id=id))
        
    try:
        df = pd.read_csv(file) if file.filename.endswith('.csv') else pd.read_excel(file)
        alts = df.iloc[:, 0].astype(str).tolist()
        criteria = df.columns[1:].tolist()
        performance = df.iloc[:, 1:].values.astype(float).tolist()
        
        with SessionLocal() as db:
            proj = db.query(Project).get(id)
            # Salin dulu: mengubah dict yang sama tidak terdeteksi SQLAlchemy, jadi tidak tersimpan
            current_data = dict(proj.data_json)
            current_data["criteria"] = criteria
            current_data["types"] = ["benefit"] * len(criteria)
            current_data["weights"] = [round(100.0 / len(criteria), 2)] * len(criteria)
            current_data["weight_method"] = "direct"
            current_data["alternatives"] = alts
            current_data["performance"] = performance
            proj.data_json = current_data
            db.commit()
            
        flash("Data dari file sudah masuk. Semua kriteria jadi benefit dengan bobot sama, jadi cek lagi tipe dan bobotnya.", "success")
    except Exception as e:
        flash(f"Gagal mengimpor file: {str(e)}", "danger")
        
    return redirect(url_for('view_project', id=id))

@app.route('/project/<int:id>/calculate')
def calculate_project(id):
    with SessionLocal() as db:
        proj = db.query(Project).get(id)
    p_data = proj.data_json
    
    inp = to_input(p_data)
    results = engine.calculate(inp)

    # Sensitivitas OAT (One-At-a-Time) untuk setiap kriteria. Skor berubah lurus terhadap
    # bobot, jadi cukup skor di bobot 0 dan 1; grafiknya digambar di static/js/hasil.js
    sensitivity = [engine.run_oat_sensitivity(inp, k, steps=2)[1] for k in range(len(inp.criteria))]

    return render_template('results.html', project=proj, data=p_data, res=results, sensitivity=sensitivity)

@app.route('/project/<int:id>/export')
def export_excel(id):
    with SessionLocal() as db:
        proj = db.query(Project).get(id)
    p_data = proj.data_json
    df = pd.DataFrame(p_data['performance'], columns=p_data['criteria'], index=p_data['alternatives'])
    output = io.BytesIO()
    with pd.ExcelWriter(output, engine='openpyxl') as writer:
        df.to_excel(writer, sheet_name='Matriks SMART')
    output.seek(0)
    return send_file(output, as_attachment=True, download_name=f"Template_SMART_{proj.name}.xlsx")

@app.route('/project/<int:id>/delete')
def delete_project(id):
    with SessionLocal() as db:
        proj = db.query(Project).get(id)
        if proj:
            db.delete(proj)
            db.commit()
            flash("Kasus dihapus.", "warning")
    return redirect(url_for('index'))

if __name__ == '__main__':
    app.run(debug=True)
