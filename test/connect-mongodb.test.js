// connectMongoDb must pass the unified topology and new url parser options to the driver, and
// let callers override them. MongoClient.connect is stubbed, so no database is needed.
// Run: node test/connect-mongodb.test.js
var assert = require('assert');
var MongoClient = require('mongodb').MongoClient;
var connectMongoDb = require('../services').connectMongoDb;

var call; // arguments of the last MongoClient.connect call
var connectError = null;
MongoClient.connect = function (url, options, cb) {
    call = { url: url, options: options };
    cb(connectError, connectError ? undefined : { db: function (name) { return { dbName: name }; } });
};

var cases = [
    ['uses the unified topology and the new url parser by default', async function () {
        var db = await connectMongoDb('mongodb://host', 'mydb');
        assert.deepStrictEqual(db, { dbName: 'mydb' });
        assert.deepStrictEqual(call, {
            url: 'mongodb://host',
            options: { useNewUrlParser: true, useUnifiedTopology: true }
        });
    }],
    ['options override the defaults and add to them', async function () {
        var options = { useUnifiedTopology: false, poolSize: 10 };
        await connectMongoDb('mongodb://host', 'mydb', options);
        assert.deepStrictEqual(call.options, { useNewUrlParser: true, useUnifiedTopology: false, poolSize: 10 });
        assert.deepStrictEqual(options, { useUnifiedTopology: false, poolSize: 10 }, 'caller options were mutated');
    }],
    ['rejects with the driver error', async function () {
        connectError = new Error('no server');
        await assert.rejects(connectMongoDb('mongodb://host', 'mydb'), /no server/);
    }]
];

(async function () {
    var passed = 0;
    for (var i = 0; i < cases.length; i++) {
        try {
            await cases[i][1]();
            passed++;
            console.log('ok - ' + cases[i][0]);
        } catch (err) {
            console.log('not ok - ' + cases[i][0]);
            console.log(err.stack);
            process.exitCode = 1;
        }
    }
    console.log(passed + ' passed' + (process.exitCode ? ', some FAILED' : ''));
})();
