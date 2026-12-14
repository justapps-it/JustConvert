# JustConvert per justOS, in justScript.
#
# Scegli un file e il formato che vuoi. L'app web converte nel browser;
# qui lavorano i programmi del computer: FFmpeg per audio e video,
# ImageMagick per le immagini, Pandoc e LibreOffice per i documenti, che il
# Negozio installa. JSON e CSV li converte JustConvert da sé (dati.as).
# Il file nuovo va accanto all'originale, che resta com'è.

import fs
import os
import path
import dati

let BLU = "#2979FF"

let cartella = ""
let voci = []
let file = nil
let tipo = ""
let formato = ""
let fatto = ""
let errore = ""
let qualita = "buona"

# Tutti i file dello stesso tipo della cartella, uno a ogni tic della
# finestra: quelli che restano, quanti erano, quanti sono andati.
let coda = []
let totale = 0
let riusciti = 0
# Gli ultimi file fatti, il più nuovo in cima.
let recenti = []

# I programmi che ci sono: il nome con cui avviarli, o "".
let programmi = {"ffmpeg": "", "magick": "", "pandoc": "", "libreoffice": ""}

let TIPI = {
    "video": ["mp4", "mkv", "webm", "mov", "avi", "m4v", "flv", "wmv", "mpg", "mpeg", "3gp", "ts"],
    "audio": ["mp3", "wav", "ogg", "flac", "m4a", "aac", "opus", "wma", "aiff"],
    "immagine": ["png", "jpg", "jpeg", "webp", "gif", "bmp", "tif", "tiff", "heic", "avif", "ico", "svg"],
    "documento": ["md", "markdown", "html", "htm", "rst", "tex", "epub", "txt", "org"],
    "ufficio": ["doc", "docx", "odt", "rtf", "xls", "xlsx", "ods", "ppt", "pptx", "odp"],
    "dati": ["json", "csv", "tsv"]
}

# In cosa si può convertire ogni tipo.
let VERSO = {
    "video": ["mp4", "webm", "mkv", "gif", "mp3", "wav"],
    "audio": ["mp3", "wav", "ogg", "flac", "m4a", "opus"],
    "immagine": ["png", "jpg", "webp", "gif", "bmp", "tiff", "pdf"],
    "documento": ["docx", "odt", "html", "md", "epub", "txt"],
    "ufficio": ["pdf", "docx", "odt", "html", "txt"],
    "dati": ["csv", "json", "json compatto"]
}

let ICONE = {"video": "film", "audio": "music", "immagine": "image", "documento": "file-text", "ufficio": "briefcase", "dati": "braces"}

# ------------------------------------------------------------ programmi

fn prova(nomi, argomenti)
    for n in nomi
        match os.run(n, argomenti)
            Ok(r) =>
                if r["code"] == 0
                    return n
            Err(e) => continue
    return ""

fn cerca_programmi()
    programmi["ffmpeg"] = prova(["ffmpeg"], ["-version"])
    programmi["magick"] = prova(["magick", "magick-im7.q16", "convert"], ["-version"])
    programmi["pandoc"] = prova(["pandoc"], ["--version"])
    programmi["libreoffice"] = prova(["libreoffice", "soffice"], ["--version"])

# Il programma che serve per andare da `tipo` a `verso`, o "" per dati.as.
fn serve(t, verso)
    if t == "video" or t == "audio"
        return "ffmpeg"
    if t == "immagine"
        return "magick"
    if t == "dati"
        return ""
    if t == "ufficio" or verso == "pdf"
        return "libreoffice"
    return "pandoc"

fn nome_programma(p)
    if p == "ffmpeg"
        return "FFmpeg"
    if p == "magick"
        return "ImageMagick"
    if p == "pandoc"
        return "Pandoc"
    return "LibreOffice"

# ------------------------------------------------------------ cartelle

fn vai(dir)
    errore = ""
    match fs.list(dir)
        Ok(nomi) =>
            cartella = dir
            let dirs = []
            let files = []
            for n in nomi
                if starts_with(n, ".")
                    continue
                let p = path.join(dir, n)
                if fs.is_dir(p)
                    dirs.push({"nome": n, "percorso": p, "cartella": true, "tipo": ""})
                else
                    files.push({"nome": n, "percorso": p, "cartella": false, "tipo": tipo_di(n)})
            voci = dirs + files
        Err(e) => errore = "Non riesco ad aprire {dir}: {e}"

fn su()
    let p = path.parent(cartella)
    if p != "" and p != cartella
        vai(p)

fn tipo_di(nome)
    let e = lower(path.ext(nome))
    for t in keys(TIPI)
        if contains(TIPI[t], e)
            return t
    return ""

fn icona(v)
    if v["cartella"]
        return "folder"
    if v["tipo"] == ""
        return "file"
    return ICONE[v["tipo"]]

fn apri(v)
    fatto = ""
    errore = ""
    if v["cartella"]
        vai(v["percorso"])
        return
    if v["tipo"] == ""
        errore = "JustConvert non sa convertire i file .{path.ext(v["nome"])}."
        return
    file = v
    tipo = v["tipo"]
    formato = ""
    let e = lower(path.ext(v["nome"]))
    for f in VERSO[tipo]
        if formato == "" and f != e and not (f == "jpg" and e == "jpeg") and not (f == "tiff" and e == "tif")
            formato = f

fn scegli(f)
    formato = f
    fatto = ""
    errore = ""

fn visibili()
    return filter(voci, |v| v["cartella"] or v["tipo"] != "")

# ------------------------------------------------------------ conversione

fn estensione(f)
    if f == "json compatto"
        return "json"
    return f

# Un nome libero accanto al file: foto.webp, poi foto (1).webp…
fn destinazione(sorgente, est)
    let dir = path.parent(sorgente)
    let base = path.stem(sorgente)
    let p = path.join(dir, "{base}.{est}")
    let n = 1
    while fs.exists(p)
        p = path.join(dir, "{base} ({n}).{est}")
        n += 1
    return p

# I programmi Linux vedono i percorsi senza "sys:".
fn per_linux(p)
    if starts_with(p, "sys:")
        return slice(p, 4)
    return p

fn argomenti_ffmpeg(da, a, verso)
    let x = ["-y", "-hide_banner", "-loglevel", "error", "-i", per_linux(da)]
    if verso == "gif"
        extend(x, ["-vf", "fps=12,scale=480:-1:flags=lanczos", "-loop", "0"])
    elif verso == "mp3"
        extend(x, ["-vn", "-c:a", "libmp3lame", "-q:a", qualita_audio()])
    elif verso == "wav" or verso == "flac"
        x.push("-vn")
    elif verso == "ogg"
        extend(x, ["-vn", "-c:a", "libvorbis", "-q:a", "6"])
    elif verso == "opus"
        extend(x, ["-vn", "-c:a", "libopus", "-b:a", "128k"])
    elif verso == "m4a"
        extend(x, ["-vn", "-c:a", "aac", "-b:a", "192k"])
    elif verso == "webm"
        extend(x, ["-c:v", "libvpx-vp9", "-crf", crf(), "-b:v", "0", "-c:a", "libopus"])
    elif verso == "mp4" or verso == "mkv"
        extend(x, ["-c:v", "libx264", "-preset", "veryfast", "-crf", crf(), "-c:a", "aac", "-b:a", "160k"])
        if verso == "mp4"
            extend(x, ["-movflags", "+faststart"])
    x.push(per_linux(a))
    return x

fn imposta_qualita(q)
    qualita = q
    fatto = ""

fn crf()
    if qualita == "piccola"
        return "30"
    if qualita == "alta"
        return "18"
    return "23"

fn qualita_audio()
    if qualita == "piccola"
        return "6"
    if qualita == "alta"
        return "0"
    return "2"

fn argomenti_magick(da, a)
    let x = [per_linux(da)]
    if qualita == "piccola"
        extend(x, ["-resize", "1600x1600>", "-quality", "70"])
    elif qualita == "alta"
        extend(x, ["-quality", "95"])
    else
        extend(x, ["-quality", "85"])
    x.push(per_linux(a))
    return x

fn esegui(programma, argomenti)
    match os.run(programma, argomenti)
        Ok(r) =>
            if r["code"] == 0
                return Ok(nil)
            return Err(ultima_riga(r["stdout"] + r["stderr"]))
        Err(e) => return Err(e)

fn ultima_riga(testo)
    let righe = filter(lines(testo), |r| trim(r) != "")
    if len(righe) == 0
        return "nessun messaggio"
    return righe[len(righe) - 1]

fn converti()
    fatto = ""
    errore = ""
    if file == nil or formato == ""
        return
    match converti_file(file["percorso"])
        Ok(a) =>
            fatto = a
            vai(cartella)
        Err(e) => errore = "Non è andata: {e}"

# Converte un file nel formato scelto; Ok(il file nuovo).
fn converti_file(da)
    let a = destinazione(da, estensione(formato))
    let p = serve(tipo, formato)
    if p != ""
        if programmi[p] == ""
            cerca_programmi()
        if programmi[p] == ""
            return Err("per questa conversione serve {nome_programma(p)}: installalo dal Negozio e riprova")
    let esito = Ok(nil)
    if p == "ffmpeg"
        esito = esegui(programmi[p], argomenti_ffmpeg(da, a, formato))
    elif p == "magick"
        esito = esegui(programmi[p], argomenti_magick(da, a))
    elif p == "pandoc"
        esito = esegui(programmi[p], [per_linux(da), "-s", "-o", per_linux(a)])
    elif p == "libreoffice"
        esito = con_libreoffice(da, a)
    else
        esito = con_dati(da, a)
    match esito
        Ok(v) =>
            recenti.insert(0, {"nome": path.name(a), "percorso": a, "formato": upper(formato)})
            if len(recenti) > 8
                recenti.pop()
            return Ok(a)
        Err(e) => return Err(e)

# I file della cartella con la stessa estensione di quello scelto.
fn simili()
    if file == nil
        return []
    let e = lower(path.ext(file["nome"]))
    return filter(voci, |v| not v["cartella"] and lower(path.ext(v["nome"])) == e)

fn converti_tutti()
    fatto = ""
    errore = ""
    if formato == ""
        return
    coda = map(simili(), |v| v["percorso"])
    totale = len(coda)
    riusciti = 0

fn ferma()
    coda = []

fn ogni()
    if len(coda) > 0
        return 30
    return 0

fn tic()
    if len(coda) == 0
        return
    let da = coda[0]
    coda = coda.slice(1)
    match converti_file(da)
        Ok(a) => riusciti += 1
        Err(e) => errore = "{path.name(da)}: {e}"
    if len(coda) == 0
        fatto = "{riusciti} file su {totale} in {upper(formato)}, nella cartella"
        vai(cartella)

fn fatti_finora()
    if totale == 0
        return 0.0
    return float(totale - len(coda)) / float(totale)

# LibreOffice sceglie il nome da sé (lo stesso, con l'estensione nuova):
# converte in una cartella temporanea e poi sposta il file al suo posto.
fn con_libreoffice(da, a)
    let tmp = path.join(path.parent(a), ".justconvert")
    fs.mkdir(tmp)
    let filtro = estensione(formato)
    if formato == "txt"
        filtro = "txt:Text"
    let esito = esegui(programmi["libreoffice"], ["--headless", "--convert-to", filtro, "--outdir", per_linux(tmp), per_linux(da)])
    let uscito = path.join(tmp, "{path.stem(da)}.{estensione(formato)}")
    match esito
        Ok(v) =>
            if not fs.exists(uscito)
                fs.remove(tmp)
                return Err("LibreOffice non ha creato il file")
            let r = fs.rename(uscito, a)
            fs.remove(tmp)
            return r
        Err(e) =>
            fs.remove(tmp)
            return Err(e)

fn con_dati(da, a)
    match fs.read(da)
        Ok(testo) =>
            let r = Err("conversione sconosciuta")
            let e = lower(path.ext(da))
            if formato == "csv" and e == "json"
                r = dati.json_csv(testo)
            elif formato == "json" and e != "json"
                r = dati.csv_json(testo)
            elif formato == "json"
                r = dati.ordina_json(testo, true)
            elif formato == "json compatto"
                r = dati.ordina_json(testo, false)
            else
                r = Err("da .{e} a {formato} non si può")
            match r
                Ok(t) => return fs.write(a, t)
                Err(m) => return Err(m)
        Err(m) => return Err("non riesco a leggere il file: {m}")

fn mostra(p)
    vai(path.parent(p))

# ------------------------------------------------------------ avvio

let casa = unwrap_or(os.env("HOME"), "sys:/home")
vai(casa)
cerca_programmi()

view
    window "JustConvert" width: 980, height: 660, accent: "#2979FF", every: ogni() -> tic()
        split
            column width: 300, gap: 10
                row gap: 12
                    image "icon.png" width: 44, height: 44, radius: 11
                    column gap: 0
                        label "JustConvert" weight: "bold"
                        label "Video, audio, immagini e documenti" size: 12, color: "muted"
                header "File" description: cartella
                    button "" icon: "arrow-up", tooltip: "Cartella sopra" -> su()
                    button "" icon: "home", tooltip: "Home" -> vai(casa)
                scroll height: 470
                    list style: "compact"
                        for v in visibili()
                            item v["nome"] icon: icona(v), active: file != nil and file["percorso"] == v["percorso"] -> apri(v)
                if len(visibili()) == 0
                    label "Qui non ci sono file da convertire." color: "#888888", size: 12
                section "Programmi"
                row gap: 6
                    pill "FFmpeg" active: programmi["ffmpeg"] != ""
                    pill "ImageMagick" active: programmi["magick"] != ""
                row gap: 6
                    pill "Pandoc" active: programmi["pandoc"] != ""
                    pill "LibreOffice" active: programmi["libreoffice"] != ""
            column gap: 14
                if file == nil
                    header "Converti" description: "Video, audio, immagini, documenti e dati"
                    if errore != ""
                        alert errore tone: "warning"
                    empty "Scegli un file" icon: "file-input", description: "A sinistra, nelle tue cartelle: il file nuovo andrà accanto all'originale"
                    if len(recenti) > 0
                        section "Fatti di recente" trailing: "{len(recenti)}"
                        list
                            for r in recenti
                                item r["nome"] icon: "file-check", trailing: r["formato"] -> mostra(r["percorso"])
                    card
                        feature "Audio e video" icon: "film", description: "MP4, WebM, MKV, GIF, MP3, WAV, FLAC… con FFmpeg"
                        feature "Immagini" icon: "image", description: "PNG, JPG, WebP, GIF, TIFF, PDF… con ImageMagick"
                        feature "Documenti" icon: "file-text", description: "Word, OpenDocument, PDF, Markdown, HTML, EPUB con LibreOffice e Pandoc"
                        feature "Dati" icon: "braces", description: "JSON e CSV, senza altri programmi"
                else
                    header file["nome"] description: "{tipo} · .{lower(path.ext(file["nome"]))}"
                    section "Converti in"
                    group direction: "row"
                        for f in VERSO[tipo]
                            button upper(f) selected: formato == f -> scegli(f)
                    if tipo == "video" or tipo == "audio" or tipo == "immagine"
                        section "Qualità"
                        group direction: "row"
                            button "File piccolo" selected: qualita == "piccola" -> imposta_qualita("piccola")
                            button "Buona" selected: qualita == "buona" -> imposta_qualita("buona")
                            button "Alta" selected: qualita == "alta" -> imposta_qualita("alta")
                    if serve(tipo, formato) != "" and programmi[serve(tipo, formato)] == ""
                        alert "Serve {nome_programma(serve(tipo, formato))}: cercalo nel Negozio e installalo." tone: "info"
                    if len(coda) > 0
                        progress fatti_finora() text: "Converto {totale - len(coda)} di {totale}…"
                    row gap: 10
                        spacer
                        if len(coda) > 0
                            button "Ferma" icon: "square" -> ferma()
                        elif len(simili()) > 1
                            button "Tutti i {len(simili())} file .{lower(path.ext(file["nome"]))}" icon: "files", tooltip: "Converte tutti quelli della cartella, uno dopo l'altro" -> converti_tutti()
                        button "Converti in {upper(formato)}" icon: "refresh-cw", style: "primary" -> converti()
                    if errore != ""
                        alert errore tone: "warning"
                    if fatto != ""
                        alert "Fatto: {fatto}" tone: "success"
