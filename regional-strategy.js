'use strict';

// NodeBB registers one strategy name for both /auth and its callback.
// Keep the provider configuration immutable across concurrent requests.
module.exports = function regionalStrategy(Strategy, options, verify, domain, regions) {
	const main = new Strategy(options, verify);
	if (!domain || !regions.length) {
		return main;
	}

	const strategies = new Map();
	for (const region of regions) {
		const suffix = `${region}.${domain}`;
		const authorizationURL = new URL(options.authorizationURL);
		const callbackURL = new URL(options.callbackURL);
		authorizationURL.hostname = `hydra.${suffix}`;
		callbackURL.hostname = `forum.${suffix}`;
		strategies.set(region, new Strategy({
			...options,
			authorizationURL: authorizationURL.href,
			callbackURL: callbackURL.href,
		}, verify));
	}

	return {
		authenticate(req, options) {
			const region = req.get('FAF-Region');
			const regional = strategies.get(region);
			const strategy = regional && req.hostname === `forum.${region}.${domain}` ? regional : main;
			// Passport installs success, fail, redirect, pass and error on this request's instance.
			const instance = Object.assign(Object.create(strategy), this);
			return instance.authenticate(req, options);
		},
	};
};
