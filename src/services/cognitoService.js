const { CognitoJwtVerifier } = require('aws-jwt-verify');
const {
  CognitoUserPool, CognitoUser, CognitoUserAttribute, AuthenticationDetails,
} = require('amazon-cognito-identity-js');

let pool, accessVerifier, idVerifier;

const getPool = () => (pool ||= new CognitoUserPool({
  UserPoolId: process.env.COGNITO_USER_POOL_ID,
  ClientId: process.env.COGNITO_CLIENT_ID,
}));

const verifierFor = (tokenUse) => CognitoJwtVerifier.create({
  userPoolId: process.env.COGNITO_USER_POOL_ID,
  clientId: process.env.COGNITO_CLIENT_ID,
  tokenUse,
});

const verifyAccessToken = (token) => (accessVerifier ||= verifierFor('access')).verify(token);
const verifyIdToken = (token) => (idVerifier ||= verifierFor('id')).verify(token);

const signUpUser = (email, password) => new Promise((resolve, reject) => {
  const attrs = [new CognitoUserAttribute({ Name: 'email', Value: email })];
  getPool().signUp(email, password, attrs, null, (err, result) => {
    if (err) return reject(err);
    resolve({ username: result.user.getUsername(), userConfirmed: result.userConfirmed });
  });
});

const confirmUser = (email, code) => new Promise((resolve, reject) => {
  new CognitoUser({ Username: email, Pool: getPool() })
    .confirmRegistration(code, true, (err, result) => (err ? reject(err) : resolve(result)));
});

const signInUser = (email, password) => new Promise((resolve, reject) => {
  const user = new CognitoUser({ Username: email, Pool: getPool() });
  user.authenticateUser(new AuthenticationDetails({ Username: email, Password: password }), {
    onSuccess: (r) => resolve({
      accessToken: r.getAccessToken().getJwtToken(),
      idToken: r.getIdToken().getJwtToken(),
      refreshToken: r.getRefreshToken().getToken(),
    }),
    onFailure: reject,
  });
});

module.exports = { signUpUser, confirmUser, signInUser, verifyAccessToken, verifyIdToken };