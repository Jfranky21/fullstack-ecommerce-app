const { expect } = require('chai');
const sinon = require('sinon');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const userModel = require('../../models/userModel');
const { api, authHeader, USER } = require('./helpers');

describe('API /auth', () => {
  afterEach(() => sinon.restore());

  describe('POST /auth/register', () => {
    it("renvoie 400 si l'email est absent", async () => {
      const res = await api().post('/auth/register').send({ password: 'secret123' });

      expect(res.status).to.equal(400);
      expect(res.body.message).to.equal('Email and password are required');
    });

    it('renvoie 400 si le mot de passe est absent', async () => {
      const res = await api().post('/auth/register').send({ email: 'evan@example.com' });

      expect(res.status).to.equal(400);
    });

    it('renvoie 409 si un compte existe déjà avec cet email, sans créer de compte', async () => {
      sinon.stub(userModel, 'findUserByEmail').resolves({ id: 1, email: 'evan@example.com' });
      const createUser = sinon.stub(userModel, 'createUser');

      const res = await api().post('/auth/register').send({ email: 'evan@example.com', password: 'secret123' });

      expect(res.status).to.equal(409);
      expect(res.body.message).to.equal('A user with that email already exists');
      expect(createUser.called).to.be.false;
    });

    it('renvoie 201 et enregistre un hash bcrypt, jamais le mot de passe en clair', async () => {
      sinon.stub(userModel, 'findUserByEmail').resolves(undefined);
      const createUser = sinon.stub(userModel, 'createUser').resolves({ id: 7, username: 'evan@example.com', email: 'evan@example.com' });

      const res = await api().post('/auth/register').send({ email: 'evan@example.com', password: 'secret123' });

      expect(res.status).to.equal(201);
      expect(res.body.user).to.deep.equal({ id: 7, username: 'evan@example.com', email: 'evan@example.com' });

      const { username, email, passwordHash } = createUser.firstCall.args[0];
      expect(username).to.equal('evan@example.com');
      expect(email).to.equal('evan@example.com');
      expect(passwordHash).to.not.equal('secret123');
      expect(await bcrypt.compare('secret123', passwordHash)).to.be.true;
    });

    it('renvoie 500 si la base de données échoue', async () => {
      sinon.stub(userModel, 'findUserByEmail').rejects(new Error('connexion perdue'));

      const res = await api().post('/auth/register').send({ email: 'evan@example.com', password: 'secret123' });

      expect(res.status).to.equal(500);
      expect(res.body.message).to.equal('Unable to register user');
    });
  });

  describe('POST /auth/login', () => {
    let storedUser;

    before(async () => {
      storedUser = {
        id: 7,
        username: 'evan@example.com',
        email: 'evan@example.com',
        password_hash: await bcrypt.hash('secret123', 4)
      };
    });

    it('renvoie 400 si un champ est absent', async () => {
      const res = await api().post('/auth/login').send({ email: 'evan@example.com' });

      expect(res.status).to.equal(400);
    });

    it("renvoie 401 si l'email est inconnu", async () => {
      sinon.stub(userModel, 'findUserByEmail').resolves(undefined);

      const res = await api().post('/auth/login').send({ email: 'inconnu@example.com', password: 'secret123' });

      expect(res.status).to.equal(401);
      expect(res.body.message).to.equal('Invalid email or password');
    });

    it('renvoie 401 avec le même message si le mot de passe est faux', async () => {
      sinon.stub(userModel, 'findUserByEmail').resolves(storedUser);

      const res = await api().post('/auth/login').send({ email: 'evan@example.com', password: 'mauvais' });

      expect(res.status).to.equal(401);
      expect(res.body.message).to.equal('Invalid email or password');
      expect(res.body).to.not.have.property('token');
    });

    it("renvoie 200 avec un jeton valide et l'utilisateur sans son hash", async () => {
      sinon.stub(userModel, 'findUserByEmail').resolves(storedUser);

      const res = await api().post('/auth/login').send({ email: 'evan@example.com', password: 'secret123' });

      expect(res.status).to.equal(200);
      expect(res.body.user).to.include({ id: 7, email: 'evan@example.com' });
      expect(res.body.user).to.not.have.property('password_hash');

      const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
      expect(decoded).to.include({ id: 7, email: 'evan@example.com' });
      expect(decoded).to.not.have.property('password_hash');
    });
  });

  describe('GET /auth/me', () => {
    it('renvoie 401 sans jeton', async () => {
      const res = await api().get('/auth/me');

      expect(res.status).to.equal(401);
    });

    it("renvoie l'utilisateur du jeton", async () => {
      const res = await api().get('/auth/me').set(authHeader());

      expect(res.status).to.equal(200);
      expect(res.body.user).to.include(USER);
    });
  });
});
