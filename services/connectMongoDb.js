"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = void 0;
var _q = _interopRequireDefault(require("q"));
var _mongodb = require("mongodb");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
// options are passed to MongoClient.connect and override these defaults, e.g.
// { useUnifiedTopology: false } goes back to the driver's legacy topology.
var _default = exports.default = function _default(dbUrl, dbName, options) {
  var deferred = _q.default.defer();
  var connectOptions = Object.assign({
    useNewUrlParser: true,
    useUnifiedTopology: true
  }, options);
  _mongodb.MongoClient.connect(dbUrl, connectOptions, function (err, client) {
    if (err) {
      deferred.reject(err);
      return;
    }
    var db = client.db(dbName);
    deferred.resolve(db);
  });
  return deferred.promise;
};
//# sourceMappingURL=connectMongoDb.js.map