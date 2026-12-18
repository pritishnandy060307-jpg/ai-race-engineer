export function parseCsv(text) {
    const source = String(text ?? "").replace(/^\\uFEFF/, "");
    if (!source.trim()) return [];
    function delimiterCounts(line) {
        const counts = { ",": 0, ";": 0, "\\t": 0 };
        let quoted = false;
        for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (ch === '"' && quoted && line[i + 1] === '"') i++;
            else if (ch === '"') quoted = !quoted;
            else if (!quoted && Object.prototype.hasOwnProperty.call(counts, ch)) counts[ch]++;
        }
        return counts;
    }
    const firstLine = source.split(/\\r?\\n/, 1)[0] || "";
    const counts = delimiterCounts(firstLine);
    const delimiter = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    const rows = [];
    let row = [], cell = "", quoted = false;
    for (let i = 0; i < source.length; i++) {
        const ch = source[i];
        if (ch === '"' && quoted && source[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') quoted = !quoted;
        else if (ch === delimiter && !quoted) { row.push(cell); cell = ""; }
        else if ((ch === "\\n" || ch === "\\r") && !quoted) {
            if (ch === "\\r" && source[i + 1] === "\\n") i++;
            row.push(cell); cell = "";
            if (row.some(value => value.trim() !== "")) rows.push(row);
            row = [];
        } else cell += ch;
    }
    if (quoted) throw new Error("CSV contains an unclosed quoted field.");
    row.push(cell);
    if (row.some(value => value.trim() !== "")) rows.push(row);
    if (rows.length < 2) return [];
    const headers = rows[0].map((value, index) => value.trim() || `column_${index + 1}`);
    return rows.slice(1).map(values => Object.fromEntries(headers.map((header, index) => [header, (values[index] ?? "").trim()])));
}
