/**
 * Ambil data JSON dari endpoint Google Sheets gviz/tq.
 */
function fetchGoogleSheetGviz(url) {
    return fetch(url)
        .then(res => {
            if (!res.ok) throw new Error("HTTP " + res.status);
            return res.text();
        })
        .then(text => {
            const jsonStr = text.substring(text.indexOf("(") + 1, text.lastIndexOf(")"));
            const jsonData = JSON.parse(jsonStr);
            return (jsonData.table && jsonData.table.rows) ? jsonData.table.rows : [];
        });
}

/**
 * Ambil nilai string sel Google Sheets secara aman.
 */
function getCellText(row, idx) {
    if (!row || !row.c || !row.c[idx]) return "";
    const cell = row.c[idx];
    const val = (cell.f !== undefined && cell.f !== null) ? cell.f : cell.v;
    return (val === null || val === undefined ? "" : val).toString().trim();
}

/**
 * Escape karakter HTML agar teks dari spreadsheet aman dirender.
 */
function escapeHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

/**
 * Escape HTML sekaligus ubah URL http(s) menjadi tautan yang rapi dan dapat di-wrap.
 */
function linkifyText(str) {
    const raw = String(str || "");
    const urlRegex = /(https?:\/\/[^\s<]+)/g;
    let lastIndex = 0;
    let out = "";
    let match;

    while ((match = urlRegex.exec(raw)) !== null) {
        out += escapeHtml(raw.slice(lastIndex, match.index));
        const safeUrl = escapeHtml(match[0]);
        out += `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="text-break">${safeUrl}</a>`;
        lastIndex = urlRegex.lastIndex;
    }
    out += escapeHtml(raw.slice(lastIndex));
    return out;
}

/**
 * Konversi string tanggal/tahun menjadi timestamp untuk pengurutan terbaru ke terlama.
 */
function parseDateScore(dateStr) {
    if (!dateStr) return 0;
    const s = dateStr.toString().trim();
    if (!s) return 0;

    const dmyMatch = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (dmyMatch) {
        return new Date(parseInt(dmyMatch[3], 10), parseInt(dmyMatch[2], 10) - 1, parseInt(dmyMatch[1], 10)).getTime() || 0;
    }
    const ymdMatch = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
    if (ymdMatch) {
        return new Date(parseInt(ymdMatch[1], 10), parseInt(ymdMatch[2], 10) - 1, parseInt(ymdMatch[3], 10)).getTime() || 0;
    }
    const yearMatch = s.match(/^(\d{4})$/);
    if (yearMatch) {
        return new Date(parseInt(yearMatch[1], 10), 0, 1).getTime() || 0;
    }
    const t = Date.parse(s);
    return isNaN(t) ? 0 : t;
}

/**
 * Render daftar mahasiswa (dengan atau tanpa NIM) secara aman.
 */
function formatStudentListHtml(students, withNim) {
    if (!students || students.length === 0) return "-";

    if (students.length === 1) {
        const item = students[0];
        const nama = typeof item === "string" ? item : item.nama;
        const nim = typeof item === "string" ? "" : item.nim;
        return `<strong>${escapeHtml(nama)}</strong>` +
            (withNim && nim ? `<br><small class="text-muted">${escapeHtml(nim)}</small>` : "");
    }

    const listItems = students.map(item => {
        const nama = typeof item === "string" ? item : item.nama;
        const nim = typeof item === "string" ? "" : item.nim;
        return `<li><strong>${escapeHtml(nama)}</strong>` +
            (withNim && nim ? ` <span class="text-muted small">(${escapeHtml(nim)})</span>` : "") +
            `</li>`;
    }).join("");

    return `<ol class="student-list">${listItems}</ol>`;
}

/**
 * Inisialisasi DataTables dengan bahasa Indonesia, autoWidth dimatikan agar proporsi CSS terjaga,
 * serta filter dropdown pencocokan persis (exact match).
 */
function initPrestasiDataTable(tableSelector, filterConfigs) {
    const dataTable = $(tableSelector).DataTable({
        autoWidth: false,
        language: {
            search: "Cari:",
            lengthMenu: "Tampilkan _MENU_ data",
            info: "Menampilkan _START_ sampai _END_ dari _TOTAL_ data",
            infoEmpty: "Menampilkan 0 data",
            infoFiltered: "(disaring dari _MAX_ total data)",
            zeroRecords: "Tidak ada data yang cocok",
            paginate: {
                first: "Pertama",
                last: "Terakhir",
                next: "Selanjutnya",
                previous: "Sebelumnya"
            }
        },
        pageLength: 10,
        order: []
    });

    (filterConfigs || []).forEach(cfg => {
        $(cfg.selector).on("change", function () {
            const val = $.fn.dataTable.util.escapeRegex(this.value);
            dataTable.column(cfg.colIndex).search(val ? "^" + val + "$" : "", true, false).draw();
        });
    });

    return dataTable;
}

/**
 * Tampilkan pesan error standar saat gagal memuat data Google Sheets.
 */
function renderSheetLoadError(tbodySelector, colspan) {
    $(tbodySelector).html(`
        <tr>
            <td colspan="${colspan}" class="text-center text-danger py-4">
                <i class="bi bi-exclamation-triangle fs-2 d-block mb-2"></i>
                Gagal memuat data dari Google Sheets. Pastikan spreadsheet telah diatur public.
            </td>
        </tr>
    `);
}

