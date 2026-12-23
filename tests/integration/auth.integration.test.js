const { expect } = require('chai');
const bcrypt = require('bcrypt');
const { api, db, createUser, count } = require('./helpers');

describe('Intégration : inscription et connexion', () => {
  it('enregistre le compte en base avec un hash bcrypt du mot de passe', async () => {
    const res = await api().post('/auth/register').send({ email: 'evan@test.com', password: 'secret123' });

    expect(res.status).to.equal(201);

    const { rows } = await db.query('SELECT username, email, password_hash FROM users');
    expect(rows).to.have.length(1);
    expect(rows[0].username).to.equal('evan@test.com');
    expect(rows[0].password_hash).to.not.equal('secret123');
    expect(await bcrypt.compare('secret123', rows[0].password_hash)).to.be.true;
  });

  it("refuse un deuxième compte avec le même email et n'en garde qu'un en base", async () => {
    await api().post('/auth/register').send({ email: 'evan@test.com', password: 'secret123' });

    const res = await api().post('/auth/register').send({ email: 'evan@test.com', password: 'autre456' });

    expect(res.status).to.equal(409);
    expect(await count('users')).to.equal(1);
  });

  it('le jeton obtenu à la connexion donne accès aux routes protégées', async () => {
    const user = await createUser();

    const res = await api().get('/auth/me').set(user.auth);

    expect(res.status).to.equal(200);
    expect(res.body.user.id).to.equal(user.id);
  });

  it('refuse la connexion avec un mauvais mot de passe', async () => {
    await createUser('evan@test.com', 'secret123');

    const res = await api().post('/auth/login').send({ email: 'evan@test.com', password: 'mauvais' });

    expect(res.status).to.equal(401);
    expect(res.body).to.not.have.property('token');
  });
});
