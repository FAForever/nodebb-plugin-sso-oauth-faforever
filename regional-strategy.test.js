'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { OAuth2Strategy } = require('passport-oauth');
const regionalStrategy = require('./regional-strategy');

const options = {
	clientID: 'forum',
	clientSecret: 'test',
	authorizationURL: 'https://hydra.example.org/oauth2/auth',
	tokenURL: 'https://hydra.example.org/oauth2/token',
	callbackURL: 'https://forum.example.org/auth/faf-nodebb/callback',
};
const strategy = regionalStrategy(OAuth2Strategy, options, () => {}, 'example.org', ['ru', 'eu']);

for (const [region, prefix] of [['ru', 'ru.'], ['global', ''], ['eu', 'eu.'], ['other', ''], [undefined, '']]) {
	test(`forum login via ${region}`, async (t) => {
		const req = { get: () => region, hostname: `forum.${prefix}example.org`, query: {} };
		const location = await new Promise((resolve, reject) => {
			const instance = Object.create(strategy);
			instance.redirect = resolve;
			instance.error = reject;
			instance.authenticate(req, { state: 'forum-state' });
		});
		const url = new URL(location);
		assert.equal(url.origin, `https://hydra.${prefix}example.org`);
		assert.equal(url.searchParams.get('redirect_uri'), `https://forum.${prefix}example.org/auth/faf-nodebb/callback`);
		assert.equal(url.searchParams.get('state'), 'forum-state');

		const exchange = t.mock.method(require('oauth').OAuth2.prototype, 'getOAuthAccessToken', () => {});
		const callback = Object.create(strategy);
		callback.error = assert.fail;
		callback.authenticate({ ...req, query: { code: 'test-code' } }, {});
		assert.equal(exchange.mock.callCount(), 1);
		const call = exchange.mock.calls[0];
		assert.equal(call.arguments[1].redirect_uri, url.searchParams.get('redirect_uri'));
		assert.equal(call.this._getAccessTokenUrl(), options.tokenURL);
	});
}
