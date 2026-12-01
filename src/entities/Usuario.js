const { EntitySchema } = require("typeorm");

//tabela de login. O campo "tipo" define "admin" ou "user"
module.exports = new EntitySchema({
  name: "Usuario",
  tableName: "usuarios",
  columns: {
    id: { primary: true, type: "int", generated: true },
    nome: { type: "varchar", length: 120 },
    email: { type: "varchar", length: 120, unique: true },
    senha_hash: { type: "varchar", length: 100, select: false }, //select:false => o hash nao vem nas consultas normais (so quando pedido explicitamente)
    tipo: { type: "varchar", length: 10, default: "user" }, //"admin" ou "user"
  },
});
