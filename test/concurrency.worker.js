const {
  parentPort,
  workerData,
} = require('node:worker_threads');

process.env.DATABASE_PATH = workerData.databasePath;

const eventService = require(
  '../src/services/eventService'
);

try {
  const barrier = new Int32Array(
    workerData.barrier
  );

  Atomics.add(barrier, 0, 1);
  Atomics.notify(barrier, 0);

  const waitResult = Atomics.wait(
    barrier,
    1,
    0,
    10000
  );

  if (waitResult === 'timed-out') {
    throw new Error('Concurrency barrier timeout');
  }

  const result = eventService.registerForEvent(
    workerData.userId,
    workerData.eventId
  );

  parentPort.postMessage({
    success: true,
    result,
  });
} catch (error) {
  parentPort.postMessage({
    success: false,
    error: error.message,
    code: error.code,
  });
}
