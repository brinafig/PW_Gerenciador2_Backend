const bcrypt = require("bcryptjs");
const AppDataSource = require("./data-source");

//Cria o primeiro administrador.
//Credenciais vem do .env: ADMIN_NOME, ADMIN_EMAIL e ADMIN_SENHA. Se o e-mail ja existe, nao faz nada.
async function seedAdmin() {
  const { ADMIN_EMAIL, ADMIN_SENHA, ADMIN_NOME } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_SENHA) {
    console.warn("ADMIN_EMAIL/ADMIN_SENHA nao definidos: nenhum administrador foi criado.");
    return;
  }
  const repo = AppDataSource.getRepository("Usuario");
  const email = ADMIN_EMAIL.trim().toLowerCase();
  if (await repo.findOneBy({ email })) return;
  await repo.save(
    repo.create({ nome: ADMIN_NOME || "Administrador", email, senha_hash: await bcrypt.hash(ADMIN_SENHA, 10), tipo: "admin" })
  );
  console.log(`Administrador criado: ${email}`);
}

module.exports = seedAdmin;
