const jwt = require("jsonwebtoken");
const AppDataSource = require("../data-source");

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "2h";

if (!JWT_SECRET) {
  //sem segredo qualquer um poderia forjar tokens
  throw new Error("Defina JWT_SECRET no arquivo .env");
}

//gera o token JWT. O payload guarda so o id do usuario, o resto e consultado no banco a cada requisicao
function gerarToken(usuario) {
  return jwt.sign({ sub: usuario.id }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

//R1:middleware que exige um JWT valido no header "Authorization: Bearer <token>"
async function autenticar(req, res, next) {
  const header = req.headers.authorization || "";
  const [esquema, token] = header.split(" ");
  if (esquema !== "Bearer" || !token)
    return res.status(401).json({ erro: "Token de autenticacao ausente." });

  try {
    const payload = jwt.verify(token, JWT_SECRET); //lanca erro se for invalido
    //busca o usuario no banco: se foi removido ou mudou de tipo, o token antigo nao vale mais
    const usuario = await AppDataSource.getRepository("Usuario").findOneBy({ id: Number(payload.sub) });
    if (!usuario) return res.status(401).json({ erro: "Usuario do token nao existe mais." });
    req.usuario = usuario; //disponivel para as proximas rotas
    next();
  } catch (err) {
    return res.status(401).json({ erro: "Token invalido ou expirado." });
  }
}

//R5: autorizacao. dewpois de autenticar. Apenas administradores passam
function exigirAdmin(req, res, next) {
  if (!req.usuario || req.usuario.tipo !== "admin")
    return res.status(403).json({ erro: "Apenas administradores podem executar esta operacao." });
  next();
}

module.exports = { gerarToken, autenticar, exigirAdmin };
