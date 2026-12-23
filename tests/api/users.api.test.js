const { expect } = require('chai');
const sinon = require('sinon');
const bcrypt = require('bcrypt');
const userModel = require('../../models/userModel');
const { api, authHeader } = require('./helpers');

const USER_ROW = { id: 7, username: 'evan', email: 'evan@example.com' };

describe('API /users', () => {
  afterEach(() => sinon.restore());

  describe('GET /users', () => {
    it('renvoie 401 sans jeton', async () => {
      const res = await api().get('/users');

      expect(res.status).to.equal(401);
    });

    it('renvoie 200 et la liste des utilisateurs', async () => {
      sinon.stub(userModel, 'getAllUsers').resolves([USER_ROW]);

      const res = await api().get('/users').set(authHeader());

      expect(res.status).to.equal(200);
      expect(res.body.users).to.deep.equal([USER_ROW]);
    });
  });

  describe('GET /users/:id', () => {
    it("renvoie 200 et l'utilisateur", async () => {
      sinon.stub(userModel, 'getUserById').resolves(USER_ROW);

      const res = await api().get('/users/7').set(authHeader());

      expect(res.status).to.equal(200);
      expect(res.body.user).to.deep.equal(USER_ROW);
    });

    it("renvoie 404 si l'utilisateur n'existe pas", async () => {
      sinon.stub(userModel, 'getUserById').resolves(undefined);

      const res = await api().get('/users/999').set(authHeader());

      expect(res.status).to.equal(404);
      expect(res.body.message).to.equal('User not found');
    });
  });

  describe('PUT /users/:id', () => {
    it('renvoie 400 si aucun champ n\'est fourni', async () => {
      const res = await api().put('/users/7').set(authHeader()).send({});

      expect(res.status).to.equal(400);
      expect(res.body.message).to.equal('At least one field is required');
    });

    it('hache le nouveau mot de passe avant de le passer au modèle', async () => {
      const updateUser = sinon.stub(userModel, 'updateUser').resolves(USER_ROW);

      const res = await api().put('/users/7').set(authHeader()).send({ password: 'nouveau123' });

      expect(res.status).to.equal(200);
      const { passwordHash } = updateUser.firstCall.args[1];
      expect(passwordHash).to.not.equal('nouveau123');
      expect(await bcrypt.compare('nouveau123', passwordHash)).to.be.true;
    });

    it("ne touche pas au mot de passe si seul l'email change", async () => {
      const updateUser = sinon.stub(userModel, 'updateUser').resolves(USER_ROW);

      await api().put('/users/7').set(authHeader()).send({ email: 'nouveau@example.com' });

      expect(updateUser.firstCall.args).to.deep.equal([
        7,
        { username: undefined, email: 'nouveau@example.com', passwordHash: undefined }
      ]);
    });

    it('renvoie 409 si le nom ou l\'email est déjà pris', async () => {
      sinon.stub(userModel, 'updateUser').rejects(Object.assign(new Error('duplicate key'), { code: '23505' }));

      const res = await api().put('/users/7').set(authHeader()).send({ email: 'pris@example.com' });

      expect(res.status).to.equal(409);
      expect(res.body.message).to.equal('Username or email already exists');
    });

    it("renvoie 404 si l'utilisateur n'existe pas", async () => {
      sinon.stub(userModel, 'updateUser').resolves(undefined);

      const res = await api().put('/users/999').set(authHeader()).send({ username: 'x' });

      expect(res.status).to.equal(404);
    });
  });

  describe('DELETE /users/:id', () => {
    it('renvoie 401 sans jeton, sans rien supprimer', async () => {
      const deleteUser = sinon.stub(userModel, 'deleteUser');

      const res = await api().delete('/users/7');

      expect(res.status).to.equal(401);
      expect(deleteUser.called).to.be.false;
    });

    it("renvoie 200 et l'utilisateur supprimé", async () => {
      sinon.stub(userModel, 'deleteUser').resolves(USER_ROW);

      const res = await api().delete('/users/7').set(authHeader());

      expect(res.status).to.equal(200);
      expect(res.body.user).to.deep.equal(USER_ROW);
    });

    it("renvoie 404 si l'utilisateur n'existe pas", async () => {
      sinon.stub(userModel, 'deleteUser').resolves(undefined);

      const res = await api().delete('/users/999').set(authHeader());

      expect(res.status).to.equal(404);
    });
  });
});
