'use strict';
/** Error helpers. Messages are shown to travellers, so write them for people. */

/** Custom code: an external API failed and there is no saved copy. The app offers Retry. */
const UPSTREAM_UNAVAILABLE = 1001;

const fail = (code, message) => {
  throw new Parse.Error(code, message);
};
const invalid = (message) => fail(Parse.Error.VALIDATION_ERROR, message);
const notFound = (message) => fail(Parse.Error.OBJECT_NOT_FOUND, message);
const forbidden = (message) => fail(Parse.Error.OPERATION_FORBIDDEN, message);

module.exports = { UPSTREAM_UNAVAILABLE, fail, invalid, notFound, forbidden };
