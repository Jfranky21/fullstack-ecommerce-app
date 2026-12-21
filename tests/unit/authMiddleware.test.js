const { expect } = require('chai');
const sinon = require('sinon');
const jwt = require('jsonwebtoken');
const { requireAuth, requireSameUser } = require('../../middleware/authMiddleware');

// Faux objet res d'Express : status() et json() renvoient res pour pouvoir
// être enchaînés comme dans le vrai code (res.status(401).json(...)).
const createRes = () => ({
  status: sinon.stub().returnsThis(),
  json: sinon.stub().returnsThis()
});

const signToken = (payload, options = {}) =>
  jwt.sign(payload, process.env.JWT_SECRET, options);

describe('authMiddleware (unit)', () => {
  afterEach(() => sinon.restore());

  describe('requireAuth', () => {
    it("renvoie 401 si l'en-tête Authorization est absent", () => {
      const req = { headers: {} };
      const res = createRes();
      const next = sinon.spy();

      requireAuth(req, res, next);

      expect(res.status.calledOnceWithExactly(401)).to.be.true;
      expect(res.json.firstCall.args[0]).to.deep.equal({ message: 'Authorization token required' });
      expect(next.called).to.be.false;
    });

    it("renvoie 401 si l'en-tête ne contient pas de jeton après « Bearer »", () => {
      const req = { headers: { authorization: 'Bearer' } };
      const res = createRes();
      const next = sinon.spy();

      requireAuth(req, res, next);

      expect(res.status.calledOnceWithExactly(401)).to.be.true;
      expect(res.json.firstCall.args[0]).to.deep.equal({ message: 'Authorization token required' });
      expect(next.called).to.be.false;
    });

    it('renvoie 401 si le jeton est mal formé', () => {
      const req = { headers: { authorization: 'Bearer pas-un-jwt' } };
      const res = createRes();
      const next = sinon.spy();

      requireAuth(req, res, next);

      expect(res.status.calledOnceWithExactly(401)).to.be.true;
      expect(res.json.firstCall.args[0]).to.deep.equal({ message: 'Invalid or expired token' });
      expect(next.called).to.be.false;
    });

    it('renvoie 401 si le jeton est signé avec un autre secret', () => {
      const token = jwt.sign({ id: 1 }, 'autre-secret');
      const req = { headers: { authorization: `Bearer ${token}` } };
      const res = createRes();
      const next = sinon.spy();

      requireAuth(req, res, next);

      expect(res.status.calledOnceWithExactly(401)).to.be.true;
      expect(res.json.firstCall.args[0]).to.deep.equal({ message: 'Invalid or expired token' });
      expect(next.called).to.be.false;
    });

    it('renvoie 401 si le jeton est expiré', () => {
      const token = signToken({ id: 1, exp: Math.floor(Date.now() / 1000) - 60 });
      const req = { headers: { authorization: `Bearer ${token}` } };
      const res = createRes();
      const next = sinon.spy();

      requireAuth(req, res, next);

      expect(res.status.calledOnceWithExactly(401)).to.be.true;
      expect(res.json.firstCall.args[0]).to.deep.equal({ message: 'Invalid or expired token' });
      expect(next.called).to.be.false;
    });

    it('appelle next() et remplit req.user si le jeton est valide', () => {
      const token = signToken({ id: 7, email: 'evan@example.com' }, { expiresIn: '1h' });
      const req = { headers: { authorization: `Bearer ${token}` } };
      const res = createRes();
      const next = sinon.spy();

      requireAuth(req, res, next);

      expect(next.calledOnce).to.be.true;
      expect(res.status.called).to.be.false;
      expect(req.user).to.include({ id: 7, email: 'evan@example.com' });
    });
  });

  describe('requireSameUser', () => {
    it("appelle next() si l'utilisateur accède à ses propres ressources", () => {
      const req = { params: { userId: '7' }, user: { id: 7 } };
      const res = createRes();
      const next = sinon.spy();

      requireSameUser()(req, res, next);

      expect(next.calledOnce).to.be.true;
      expect(res.status.called).to.be.false;
    });

    it("renvoie 403 si l'utilisateur accède aux ressources d'un autre", () => {
      const req = { params: { userId: '8' }, user: { id: 7 } };
      const res = createRes();
      const next = sinon.spy();

      requireSameUser()(req, res, next);

      expect(res.status.calledOnceWithExactly(403)).to.be.true;
      expect(res.json.firstCall.args[0]).to.deep.equal({ message: 'You can only access your own resources' });
      expect(next.called).to.be.false;
    });

    it("renvoie 400 si l'id dans l'URL n'est pas un entier", () => {
      const req = { params: { userId: 'abc' }, user: { id: 7 } };
      const res = createRes();
      const next = sinon.spy();

      requireSameUser()(req, res, next);

      expect(res.status.calledOnceWithExactly(400)).to.be.true;
      expect(res.json.firstCall.args[0]).to.deep.equal({ message: 'Valid user id is required' });
      expect(next.called).to.be.false;
    });

    it("renvoie 400 si l'id dans l'URL est décimal", () => {
      const req = { params: { userId: '7.5' }, user: { id: 7 } };
      const res = createRes();
      const next = sinon.spy();

      requireSameUser()(req, res, next);

      expect(res.status.calledOnceWithExactly(400)).to.be.true;
      expect(next.called).to.be.false;
    });

    it("renvoie 403 si req.user est absent", () => {
      const req = { params: { userId: '7' } };
      const res = createRes();
      const next = sinon.spy();

      requireSameUser()(req, res, next);

      expect(res.status.calledOnceWithExactly(403)).to.be.true;
      expect(next.called).to.be.false;
    });

    it("accepte un id utilisateur du jeton fourni sous forme de chaîne", () => {
      const req = { params: { userId: '7' }, user: { id: '7' } };
      const res = createRes();
      const next = sinon.spy();

      requireSameUser()(req, res, next);

      expect(next.calledOnce).to.be.true;
    });

    it('utilise le nom de paramètre fourni', () => {
      const req = { params: { id: '7' }, user: { id: 7 } };
      const res = createRes();
      const next = sinon.spy();

      requireSameUser('id')(req, res, next);

      expect(next.calledOnce).to.be.true;
    });
  });
});
