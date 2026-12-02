use std::{fs, os::windows::fs::MetadataExt, time::Duration};

const PREFIJO: &str = "zamorApp Escritorio-";
const ANTIGUEDAD: Duration = Duration::from_secs(7 * 24 * 60 * 60);
const PUNTO_DE_REANALISIS: u32 = 0x0400;

fn version_numerica(texto: &str) -> Option<[u64; 3]> {
    let mut partes = texto.split('.');
    let version = [
        partes.next()?.parse().ok()?,
        partes.next()?.parse().ok()?,
        partes.next()?.parse().ok()?,
    ];
    partes.next().is_none().then_some(version)
}

fn descartable(meta: &fs::Metadata) -> bool {
    meta.file_attributes() & PUNTO_DE_REANALISIS == 0
        && meta.modified().ok().and_then(|hora| hora.elapsed().ok()).is_some_and(|edad| edad >= ANTIGUEDAD)
}

pub fn limpiar_actualizadores_antiguos(actual: &str) -> usize {
    let Some(vigente) = version_numerica(actual) else { return 0 };
    let Ok(raiz) = std::env::temp_dir().canonicalize() else { return 0 };
    let Ok(carpetas) = fs::read_dir(raiz) else { return 0 };
    let mut retirados = 0;
    for carpeta in carpetas.flatten() {
        let nombre = carpeta.file_name();
        let Some((version, sufijo)) = nombre.to_str().and_then(|n| n.strip_prefix(PREFIJO))
            .and_then(|n| n.split_once("-updater-")) else { continue };
        if sufijo.len() != 6 || !sufijo.bytes().all(|b| b.is_ascii_alphanumeric())
            || version_numerica(version).is_none_or(|v| v >= vigente) { continue; }
        let ruta = carpeta.path();
        if !fs::symlink_metadata(&ruta).is_ok_and(|m| m.is_dir() && descartable(&m)) { continue; }
        let Ok(mut contenido) = fs::read_dir(&ruta) else { continue };
        let Some(primero) = contenido.next() else {
            if fs::remove_dir(ruta).is_ok() { retirados += 1; }
            continue;
        };
        let Ok(archivo) = primero else { continue };
        if contenido.next().is_some() || archivo.file_name() != format!("{PREFIJO}{version}-installer.exe").as_str() {
            continue;
        }
        if fs::symlink_metadata(archivo.path()).is_ok_and(|m| m.is_file() && descartable(&m))
            && fs::remove_file(archivo.path()).is_ok() && fs::remove_dir(ruta).is_ok() {
            retirados += 1;
        }
    }
    retirados
}
