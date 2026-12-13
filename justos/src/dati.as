# dati.as — JSON e CSV, convertiti senza altri programmi.

import json

# Un campo del CSV, tra virgolette quando serve.
fn campo(v)
    let t = ""
    if v == nil
        t = ""
    elif type_of(v) == "string"
        t = v
    elif type_of(v) == "map" or type_of(v) == "list"
        t = json.stringify(v)
    else
        t = str(v)
    if contains(t, ",") or contains(t, "\"") or contains(t, "\n") or contains(t, "\r")
        return "\"" + replace(t, "\"", "\"\"") + "\""
    return t

# Una lista di oggetti in CSV: le colonne sono tutte le chiavi, nell'ordine
# in cui compaiono.
fn json_csv(testo)
    match json.parse(testo)
        Ok(v) =>
            let righe = v
            if type_of(v) == "map"
                righe = [v]
            if type_of(righe) != "list" or len(righe) == 0
                return Err("il JSON non è una lista di oggetti")
            let colonne = []
            for r in righe
                if type_of(r) != "map"
                    return Err("il JSON non è una lista di oggetti")
                for k in keys(r)
                    if not contains(colonne, k)
                        colonne.push(k)
            let fuori = join(map(colonne, campo), ",") + "\n"
            for r in righe
                fuori += join(map(colonne, |k| campo(unwrap_or(get(r, k), nil))), ",") + "\n"
            return Ok(fuori)
        Err(e) => return Err("il JSON non è valido: {e}")

# Le righe di un CSV, con i campi tra virgolette e gli a capo dentro.
fn leggi_csv(testo, sep)
    let righe = []
    let riga = []
    let f = ""
    let virgolette = false
    let cs = chars(testo)
    let i = 0
    while i < len(cs)
        let c = cs[i]
        if virgolette
            if c == "\""
                if i + 1 < len(cs) and cs[i + 1] == "\""
                    f += "\""
                    i += 1
                else
                    virgolette = false
            else
                f += c
        elif c == "\""
            virgolette = true
        elif c == sep
            riga.push(f)
            f = ""
        elif c == "\n"
            riga.push(f)
            righe.push(riga)
            riga = []
            f = ""
        elif c != "\r"
            f += c
        i += 1
    if f != "" or len(riga) > 0
        riga.push(f)
        righe.push(riga)
    return righe

# Il separatore più probabile: virgola, punto e virgola (Excel in italiano)
# o tabulazione, contati nella prima riga.
fn separatore(testo)
    let prima = testo
    let a = index_of(testo, "\n")
    if is_some(a)
        prima = slice(testo, 0, unwrap(a))
    let meglio = ","
    let quanti = 0
    for s in [",", ";", "\t"]
        let n = len(split(prima, s)) - 1
        if n > quanti
            meglio = s
            quanti = n
    return meglio

# I numeri restano numeri, il resto testo.
fn valore(t)
    if t == ""
        return ""
    # Gli zeri davanti contano (CAP, codici): resta testo.
    if len(t) > 1 and starts_with(t, "0") and not starts_with(t, "0.")
        return t
    let n = parse_int(t)
    if is_some(n) and str(unwrap(n)) == t
        return unwrap(n)
    let x = parse_float(t)
    if is_some(x) and not contains(t, " ")
        return unwrap(x)
    return t

fn csv_json(testo)
    let righe = leggi_csv(testo, separatore(testo))
    if len(righe) == 0
        return Err("il CSV è vuoto")
    let colonne = righe[0]
    let fuori = []
    for r in slice(righe, 1)
        if len(r) == 1 and r[0] == ""
            continue
        let o = {}
        for i in 0..len(colonne)
            let v = ""
            if i < len(r)
                v = r[i]
            o[colonne[i]] = valore(v)
        fuori.push(o)
    return Ok(json.stringify(fuori, 2) + "\n")

fn ordina_json(testo, rientro)
    match json.parse(testo)
        Ok(v) =>
            if rientro
                return Ok(json.stringify(v, 2) + "\n")
            return Ok(json.stringify(v))
        Err(e) => return Err("il JSON non è valido: {e}")
