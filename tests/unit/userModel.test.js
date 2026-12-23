const { expect } = require('chai');
const sinon = require('sinon');
const db = require('../../db');
const userModel = require('../../models/userModel');

// Partie de la requête SQL qui décrit les colonnes renvoyées au code appelant.
const returnedColumns = (sql) => {
  const match = sql.match(/RETURNING([\s\S]*)$/) || sql.match(/SELECT([\s\S]*?)FROM/);
  return match[1];
};

describe('userModel (unit)', () => {
  afterEach(() => sinon.restore());

  describe('createUser', () => {
    it("insère l'utilisateur avec les paramètres dans le bon ordre et renvoie la ligne créée", async () => {
      const created = { id: 1, username: 'evan', email: 'evan@example.com' };
      const stub = sinon.stub(db, 'query').resolves({ rows: [created] });

      const result = await userModel.createUser({
        username: 'evan',
        email: 'evan@example.com',
        passwordHash: 'hash123'
      });

      expect(result).to.deep.equal(created);
      expect(stub.calledOnce).to.be.true;
      expect(stub.firstCall.args[0]).to.match(/INSERT INTO users/);
      expect(stub.firstCall.args[1]).to.deep.equal(['evan', 'evan@example.com', 'hash123']);
    });

    it('ne renvoie pas le hash du mot de passe', async () => {
      const stub = sinon.stub(db, 'query').resolves({ rows: [{ id: 1 }] });

      await userModel.createUser({ username: 'evan', email: 'evan@example.com', passwordHash: 'hash123' });

      expect(returnedColumns(stub.firstCall.args[0])).to.not.include('password_hash');
    });

    it("propage l'erreur de la base (ex. email déjà utilisé)", async () => {
      const dbError = Object.assign(new Error('duplicate key value'), { code: '23505' });
      sinon.stub(db, 'query').rejects(dbError);

      let caught;
      try {
        await userModel.createUser({ username: 'evan', email: 'evan@example.com', passwordHash: 'hash123' });
      } catch (err) {
        caught = err;
      }

      expect(caught).to.equal(dbError);
    });
  });

  describe('findUserByEmail', () => {
    it("cherche par email et renvoie l'utilisateur avec son hash (nécessaire à la connexion)", async () => {
      const user = { id: 1, email: 'evan@example.com', password_hash: 'hash123' };
      const stub = sinon.stub(db, 'query').resolves({ rows: [user] });

      const result = await userModel.findUserByEmail('evan@example.com');

      expect(result).to.deep.equal(user);
      expect(stub.firstCall.args[0]).to.match(/WHERE email = \$1/);
      expect(stub.firstCall.args[1]).to.deep.equal(['evan@example.com']);
      expect(returnedColumns(stub.firstCall.args[0])).to.include('password_hash');
    });

    it("renvoie undefined si aucun utilisateur n'a cet email", async () => {
      sinon.stub(db, 'query').resolves({ rows: [] });

      expect(await userModel.findUserByEmail('inconnu@example.com')).to.be.undefined;
    });
  });

  describe('getAllUsers', () => {
    it('renvoie toutes les lignes, triées par id', async () => {
      const users = [{ id: 1 }, { id: 2 }];
      const stub = sinon.stub(db, 'query').resolves({ rows: users });

      const result = await userModel.getAllUsers();

      expect(result).to.deep.equal(users);
      expect(stub.firstCall.args[0]).to.match(/ORDER BY id ASC/);
    });

    it("renvoie un tableau vide s'il n'y a aucun utilisateur", async () => {
      sinon.stub(db, 'query').resolves({ rows: [] });

      expect(await userModel.getAllUsers()).to.deep.equal([]);
    });

    it('ne renvoie pas le hash du mot de passe', async () => {
      const stub = sinon.stub(db, 'query').resolves({ rows: [] });

      await userModel.getAllUsers();

      expect(returnedColumns(stub.firstCall.args[0])).to.not.include('password_hash');
    });
  });

  describe('getUserById', () => {
    it("renvoie l'utilisateur correspondant à l'id", async () => {
      const user = { id: 3, username: 'william' };
      const stub = sinon.stub(db, 'query').resolves({ rows: [user] });

      const result = await userModel.getUserById(3);

      expect(result).to.deep.equal(user);
      expect(stub.firstCall.args[1]).to.deep.equal([3]);
    });

    it("renvoie undefined si l'utilisateur n'existe pas", async () => {
      sinon.stub(db, 'query').resolves({ rows: [] });

      expect(await userModel.getUserById(999)).to.be.undefined;
    });

    it('ne renvoie pas le hash du mot de passe', async () => {
      const stub = sinon.stub(db, 'query').resolves({ rows: [] });

      await userModel.getUserById(3);

      expect(returnedColumns(stub.firstCall.args[0])).to.not.include('password_hash');
    });
  });

  describe('updateUser', () => {
    it("met à jour l'utilisateur avec les paramètres dans le bon ordre (id en dernier)", async () => {
      const updated = { id: 3, username: 'will', email: 'will@example.com' };
      const stub = sinon.stub(db, 'query').resolves({ rows: [updated] });

      const result = await userModel.updateUser(3, {
        username: 'will',
        email: 'will@example.com',
        passwordHash: 'newhash'
      });

      expect(result).to.deep.equal(updated);
      expect(stub.firstCall.args[0]).to.match(/UPDATE users/);
      expect(stub.firstCall.args[1]).to.deep.equal(['will', 'will@example.com', 'newhash', 3]);
    });

    it('transmet undefined pour les champs absents (COALESCE garde alors la valeur actuelle)', async () => {
      const stub = sinon.stub(db, 'query').resolves({ rows: [{ id: 3 }] });

      await userModel.updateUser(3, { email: 'will@example.com' });

      expect(stub.firstCall.args[1]).to.deep.equal([undefined, 'will@example.com', undefined, 3]);
      expect(stub.firstCall.args[0]).to.match(/COALESCE\(\$1, username\)/);
    });

    it("renvoie undefined si l'utilisateur n'existe pas", async () => {
      sinon.stub(db, 'query').resolves({ rows: [] });

      expect(await userModel.updateUser(999, { username: 'x' })).to.be.undefined;
    });

    it('ne renvoie pas le hash du mot de passe', async () => {
      const stub = sinon.stub(db, 'query').resolves({ rows: [] });

      await userModel.updateUser(3, { passwordHash: 'newhash' });

      expect(returnedColumns(stub.firstCall.args[0])).to.not.include('password_hash');
    });
  });

  describe('deleteUser', () => {
    it("supprime l'utilisateur et renvoie la ligne supprimée", async () => {
      const deleted = { id: 3, username: 'william' };
      const stub = sinon.stub(db, 'query').resolves({ rows: [deleted] });

      const result = await userModel.deleteUser(3);

      expect(result).to.deep.equal(deleted);
      expect(stub.firstCall.args[0]).to.match(/DELETE FROM users/);
      expect(stub.firstCall.args[1]).to.deep.equal([3]);
    });

    it("renvoie undefined si l'utilisateur n'existe pas", async () => {
      sinon.stub(db, 'query').resolves({ rows: [] });

      expect(await userModel.deleteUser(999)).to.be.undefined;
    });

    it('ne renvoie pas le hash du mot de passe', async () => {
      const stub = sinon.stub(db, 'query').resolves({ rows: [] });

      await userModel.deleteUser(3);

      expect(returnedColumns(stub.firstCall.args[0])).to.not.include('password_hash');
    });
  });
});
