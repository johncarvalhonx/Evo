fn main() {
    // O icone vira recurso embutido no .exe. Sem declarar isto, trocar a arte
    // nao invalida a compilacao: o cargo considera tudo atualizado e o
    // executavel sai com o icone anterior.
    println!("cargo:rerun-if-changed=icons/icon.ico");

    tauri_build::build()
}
