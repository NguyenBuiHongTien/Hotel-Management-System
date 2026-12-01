// Safe to run again on existing volumes; never reset a replica set or data.
try {
  rs.status();
  print('Replica set already initialized');
} catch (error) {
  if (error.code !== 94 && error.codeName !== 'NotYetInitialized') {
    throw error;
  }
  const result = rs.initiate({
    _id: 'rs0',
    members: [{ _id: 0, host: 'mongodb:27017' }],
  });
  if (!result.ok) {
    throw new Error(`Replica set initialization failed: ${JSON.stringify(result)}`);
  }
}

let ready = false;
for (let attempt = 0; attempt < 60; attempt += 1) {
  if (db.hello().isWritablePrimary) {
    ready = true;
    break;
  }
  sleep(1000);
}
if (!ready) {
  throw new Error('MongoDB did not become writable primary within 60 seconds');
}
print('MongoDB replica set is ready');
