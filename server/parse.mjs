// Starts a Parse Server configured like Back4App, with the TripSmart Cloud Code.
import http from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { ParseServer } from 'parse-server';
import { MongoMemoryServer } from 'mongodb-memory-server';

const path = (p) => fileURLToPath(new URL(p, import.meta.url));

/** Writes e-mails to server/.outbox instead of sending them. */
function outboxAdapter(outbox) {
  const deliver = (kind) => async ({ user, link }) => {
    const mail = { kind, to: user.get('email'), link, at: new Date().toISOString() };
    outbox.push(mail);
    mkdirSync(path('.outbox'), { recursive: true });
    writeFileSync(path(`.outbox/${kind}-${Date.now()}.json`), JSON.stringify(mail, null, 2));
    if (!process.env.NODE_TEST_CONTEXT) console.log(`[mail] ${kind} for ${mail.to}\n       ${link}`);
  };
  return { sendVerificationEmail: deliver('verify'), sendPasswordResetEmail: deliver('reset'), sendMail: async (m) => outbox.push(m) };
}

export async function startParse({ port, appId, jsKey, masterKey, dataDir, quiet = true }) {
  if (dataDir) mkdirSync(dataDir, { recursive: true });
  const mongo = await MongoMemoryServer.create({
    instance: { dbName: 'tripsmart', ...(dataDir ? { dbPath: dataDir, storageEngine: 'wiredTiger' } : {}) },
  });
  const serverURL = `http://127.0.0.1:${port}/parse`;
  const outbox = [];
  const server = new ParseServer({
    appName: 'TripSmart', appId, javascriptKey: jsKey, masterKey, serverURL,
    publicServerURL: `http://localhost:${port}/parse`, databaseURI: mongo.getUri('tripsmart'),
    cloud: path('../cloud/main.js'), emailAdapter: outboxAdapter(outbox), verifyUserEmails: false,
    masterKeyIps: ['0.0.0.0/0', '::/0'], allowClientClassCreation: false, allowExpiredAuthDataToken: false, enableInsecureAuthAdapters: false,
    passwordPolicy: { validatorPattern: /^.{8,}$/, validationError: 'Password must be at least 8 characters.' },
    encodeParseObjectInCloudFunction: true, silent: quiet, logLevel: quiet ? 'error' : 'warn', logsFolder: null,
    pages: { enableRouter: true },
  });
  await server.start();
  const app = express();
  app.use('/parse', server.app);
  const web = http.createServer(app);
  await new Promise((ok, no) => web.listen(port, '0.0.0.0', ok).once('error', no));
  return {
    serverURL, outbox,
    async stop() {
      await new Promise((r) => { web.close(r); web.closeAllConnections(); });
      await server.handleShutdown();
      await mongo.stop();
    },
  };
}
