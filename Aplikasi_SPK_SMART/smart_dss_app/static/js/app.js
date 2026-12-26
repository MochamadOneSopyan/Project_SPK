// Dialog konfirmasi. Mengembalikan Promise<boolean>.
function tanya(judul, isi, ya) {
    const dlg = document.getElementById('dlgTanya');
    document.getElementById('dlgTanyaJudul').textContent = judul;
    document.getElementById('dlgTanyaIsi').textContent = isi;
    document.getElementById('dlgTanyaYa').textContent = ya;
    dlg.returnValue = 'batal';
    dlg.showModal();
    return new Promise((selesai) => {
        dlg.addEventListener('close', () => selesai(dlg.returnValue === 'ya'), { once: true });
    });
}

document.addEventListener('click', async (e) => {
    const buka = e.target.closest('[data-open]');
    if (buka) document.getElementById(buka.dataset.open).showModal();

    const tutup = e.target.closest('[data-close]');
    if (tutup) tutup.closest('dialog').close();

    const pesan = e.target.closest('[data-dismiss]');
    if (pesan) pesan.parentElement.remove();

    const link = e.target.closest('a[data-tanya]');
    if (link) {
        e.preventDefault();
        if (await tanya(link.dataset.tanya, link.dataset.isi, link.dataset.ya)) location.href = link.href;
    }
});
