import q from 'q';
import {MongoClient} from 'mongodb';

// options are passed to MongoClient.connect and override these defaults, e.g.
// { useUnifiedTopology: false } goes back to the driver's legacy topology.
export default (dbUrl, dbName, options) => {
	var deferred = q.defer();
	var connectOptions = Object.assign({
		useNewUrlParser: true,
		useUnifiedTopology: true
	}, options);
	MongoClient.connect(dbUrl, connectOptions, function (err, client) {
		if (err) {
			deferred.reject(err);
			return;
		}
		var db = client.db(dbName);
		deferred.resolve(db);
	});
	return deferred.promise;
}
