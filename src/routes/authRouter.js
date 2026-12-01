const express = require("express");
const bcrypt = require("bcryptjs");
const AppDataSource = require("../data-source");
const { gerarToken, autenticar } = require("../middleware/auth");

const repo = () => AppDataSource.getRepository("Usuario");
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SENHA_MIN = 6;

//remove o hash antes de devolver o usuario ao frontend
const publico = ({ id, nome, email, tipo }) => ({ id, nome, email, tipo });

const normalizarEmail = (e) => String(e || "").trim().toLowerCase();

//valida nome/email/senha. Devolve a mensagem de erro ou null se estiver ok
function validar({ nome, email, senha }, { senhaObrigatoria }) {
  if (!nome || !String(nome).trim()) return "Informe o nome.";
  if (!EMAIL_REGEX.test(email)) return "E-mail invalido.";
  if (senhaObrigatoria || senha !== undefined) {
    if (typeof senha !== "string" || senha.length < SENHA_MIN)
      return `A senha deve ter no minimo ${SENHA_MIN} caracteres.`;
  }
  return null;
}

//rotas publicas de cadastro/login
const authRouter = express.Router();

//R3: o proprio usuario cria seu login. todo cadastro publico e "user"
authRouter.post("/register", async (req, res) => {
  try {
    const email = normalizarEmail(req.body.email);
    const { nome, senha } = req.body;
    const erro = validar({ nome, email, senha }, { senhaObrigatoria: true });
    if (erro) return res.status(400).json({ erro });

    const novo = await repo().save(
      repo().create({ nome: nome.trim(), email, senha_hash: await bcrypt.hash(senha, 10), tipo: "user" })
    );
    res.status(201).json({ token: gerarToken(novo), usuario: publico(novo) });
  } catch (err) {
    if (err.code === "23505") return res.status(409).json({ erro: "Este e-mail ja esta cadastrado." });
    console.error(err);
    res.status(500).json({ erro: "Erro interno do servidor." });
  }
});

authRouter.post("/login", async (req, res) => {
  try {
    const email = normalizarEmail(req.body.email);
    const senha = req.body.senha;
    //addSelect para trazer o hash, que normalmente fica oculto
    const usuario = await repo()
      .createQueryBuilder("u")
      .addSelect("u.senha_hash")
      .where("u.email = :email", { email })
      .getOne();
    //mesma mensagem para "email nao existe" e "senha errada", para nao revelar quais e-mails estao cadastrados
    const ok = usuario && typeof senha === "string" && (await bcrypt.compare(senha, usuario.senha_hash));
    if (!ok) return res.status(401).json({ erro: "E-mail ou senha incorretos." });
    res.json({ token: gerarToken(usuario), usuario: publico(usuario) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro interno do servidor." });
  }
});

//R 4: so existe /me (o usuario do token). Nao ha rota que receba o id de outro usuario,
//entao e impossivel ver dados dos outros
const meRouter = express.Router();
meRouter.use(autenticar);

meRouter.get("/", (req, res) => res.json(publico(req.usuario)));

meRouter.put("/", async (req, res) => {
  try {
    const nome = req.body.nome !== undefined ? req.body.nome : req.usuario.nome;
    const email = req.body.email !== undefined ? normalizarEmail(req.body.email) : req.usuario.email;
    const { senha, senhaAtual } = req.body;
    const trocaSenha = senha !== undefined && senha !== "";

    const erro = validar({ nome, email, senha: trocaSenha ? senha : undefined }, { senhaObrigatoria: false });
    if (erro) return res.status(400).json({ erro });

    const dados = { nome: String(nome).trim(), email }; // "tipo" nao e aceito: ninguem se promove a admin
    if (trocaSenha) {
      //exige a senha atual para trocar a senha 
      const comHash = await repo().createQueryBuilder("u").addSelect("u.senha_hash").where("u.id = :id", { id: req.usuario.id }).getOne();
      if (typeof senhaAtual !== "string" || !(await bcrypt.compare(senhaAtual, comHash.senha_hash)))
        return res.status(400).json({ erro: "Senha atual incorreta." });
      dados.senha_hash = await bcrypt.hash(senha, 10);
    }

    await repo().update(req.usuario.id, dados);
    res.json(publico(await repo().findOneBy({ id: req.usuario.id })));
  } catch (err) {
    if (err.code === "23505") return res.status(409).json({ erro: "Este e-mail ja esta em uso." });
    console.error(err);
    res.status(500).json({ erro: "Erro interno do servidor." });
  }
});

module.exports = { authRouter, meRouter };
