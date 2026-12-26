from flask import Flask, render_template, request, redirect, url_for, send_file, flash
import pandas as pd
import numpy as np
import io
import matplotlib
matplotlib.use('Agg') 
import matplotlib.pyplot as plt
import base64

from core.models import init_db, Project, SessionLocal
from core.engine import SMARTEngine, SMARTInput

app = Flask(__name__)
app.secret_key = "smart_unpam_secret"

# Inisialisasi Database & Engine
init_db()
engine = SMARTEngine()

# Set Style Matplotlib agar Serasi dengan UI Modern (Bootstrap 5)
plt.style.use('seaborn-v0_8-whitegrid' if 'seaborn-v0_8-whitegrid' in plt.style.available else 'default')
plt.rcParams['font.family'] = 'sans-serif'
plt.rcParams['font.size'] = 10

@app.route('/')
def index():
    with SessionLocal() as db:
        projects = db.query(Project).all()
    return render_template('index.html', projects=projects)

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
            flash("Nama proyek sudah digunakan!", "danger")
        else:
            new_p = Project(name=name, description=desc, data_json=default_data)
            db.add(new_p)
            db.commit()
            flash("Studi Kasus Baru Berhasil Dibuat!", "success")
            
    return redirect(url_for('index'))

@app.route('/project/<int:id>')
def view_project(id):
    with SessionLocal() as db:
        project = db.query(Project).get(id)
    if not project: 
        flash("Proyek tidak ditemukan!", "danger")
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
        
    flash("Konfigurasi Matriks Berhasil Diperbarui!", "success")
    return redirect(url_for('view_project', id=id))

@app.route('/project/<int:id>/upload', methods=['POST'])
def upload_file(id):
    file = request.files.get('file')
    if not file or file.filename == '':
        flash("Pilih file CSV atau Excel terlebih dahulu!", "danger")
        return redirect(url_for('view_project', id=id))
        
    try:
        df = pd.read_csv(file) if file.filename.endswith('.csv') else pd.read_excel(file)
        alts = df.iloc[:, 0].astype(str).tolist()
        criteria = df.columns[1:].tolist()
        performance = df.iloc[:, 1:].values.astype(float).tolist()
        
        with SessionLocal() as db:
            proj = db.query(Project).get(id)
            current_data = proj.data_json
            current_data["criteria"] = criteria
            current_data["types"] = ["benefit"] * len(criteria)
            current_data["weights"] = [round(100.0 / len(criteria), 2)] * len(criteria)
            current_data["weight_method"] = "direct"
            current_data["alternatives"] = alts
            current_data["performance"] = performance
            proj.data_json = current_data
            db.commit()
            
        flash("Data Berhasil Diimpor dari File!", "success")
    except Exception as e:
        flash(f"Gagal mengimpor file: {str(e)}", "danger")
        
    return redirect(url_for('view_project', id=id))

@app.route('/project/<int:id>/calculate')
def calculate_project(id):
    with SessionLocal() as db:
        proj = db.query(Project).get(id)
    p_data = proj.data_json
    
    inp = SMARTInput(
        alternatives=p_data['alternatives'], 
        criteria=p_data['criteria'],
        performance=np.array(p_data['performance']), 
        weights_raw=np.array(p_data['weights']),
        types=p_data['types'], 
        weight_method=p_data.get('weight_method', 'direct')
    )
    
    results = engine.calculate(inp)
    
    # Sensitivitas OAT (One-At-a-Time)
    target_idx = 0 
    w_vals, scores_history = engine.run_oat_sensitivity(inp, target_idx)
    
    # Modern Plotting Styling
    fig, ax = plt.subplots(figsize=(8, 4.2), dpi=120)
    colors = plt.cm.tab10(np.linspace(0, 1, len(p_data['alternatives'])))
    
    for i, name in enumerate(p_data['alternatives']):
        alt_scores = [step[i] for step in scores_history]
        ax.plot(w_vals, alt_scores, marker='o', markersize=4, linewidth=2, label=name, color=colors[i])
        
    ax.set_title(f"Simulasi Variasi Bobot: {p_data['criteria'][target_idx]}", fontsize=11, fontweight='bold', pad=12)
    ax.set_xlabel(f"Bobot {p_data['criteria'][target_idx]} (0.0 - 1.0)", fontsize=9, labelpad=8)
    ax.set_ylabel("Skor Akhir V(a_i)", fontsize=9, labelpad=8)
    ax.legend(title="Alternatif", bbox_to_anchor=(1.02, 1), loc='upper left', frameon=True, facecolor='#ffffff', edgecolor='#e2e8f0')
    ax.grid(True, linestyle='--', alpha=0.5)
    
    # Remove top & right spines for cleaner modern look
    ax.spines['top'].set_visible(False)
    ax.spines['right'].set_visible(False)
    
    plt.tight_layout()
    
    img_buf = io.BytesIO()
    plt.savefig(img_buf, format='png', bbox_inches='tight', transparent=False, facecolor='#ffffff')
    img_buf.seek(0)
    plt.close(fig)
    
    chart_base64 = base64.b64encode(img_buf.getvalue()).decode('utf-8')
    return render_template('results.html', project=proj, data=p_data, res=results, chart=chart_base64)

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
            flash("Studi Kasus Berhasil Dihapus!", "warning")
    return redirect(url_for('index'))

if __name__ == '__main__':
    app.run(debug=True)