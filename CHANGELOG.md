## [2.0.0](https://github.com/archoleat/nearby-city/compare/v1.0.1...v2.0.0) (2027-01-01)

### ⚠ BREAKING CHANGES

* createNearbyCity now accepts city rows and returns a
  synchronous lookup by GeoNames ID. The HTTP server and IP-based resolver
  have been removed.
* pass findCity and findMajorCities to createNearbyCity
  instead of an array and await the returned lookup function.

### Features

* add a built-in GeoNames adapter for PostgreSQL ([64071a6](https://github.com/archoleat/nearby-city/commit/64071a6211125c3cff93c68075420913fecc2f33))
* find nearby cities by GeoNames ID using application data ([ea22f4f](https://github.com/archoleat/nearby-city/commit/ea22f4f12184279f0930fda420cc8b886dd35904))
* load cities on demand and cache recent lookups ([6c41792](https://github.com/archoleat/nearby-city/commit/6c41792390f8f5cbe18c11034628c220f6007f09))

### Documentation

* clarify NGINX headers and IP lookups ([610da81](https://github.com/archoleat/nearby-city/commit/610da814dbfe1362eb805ee8ac1810accc79a637))
* **readme:** remove redundant name ([fff862f](https://github.com/archoleat/nearby-city/commit/fff862ffa47800e3d80fbd26ad79b1b13d9dda8b))
* remove the runtime section from the README ([a12be20](https://github.com/archoleat/nearby-city/commit/a12be2057354c3d76aacf5273a980482e9547430))
* shorten usage and restore the shared README structure ([ad2c5b6](https://github.com/archoleat/nearby-city/commit/ad2c5b6276a12c68b71537c015e4bcd865dd7393))
* simplify NGINX setup for direct IP lookups ([d866ab6](https://github.com/archoleat/nearby-city/commit/d866ab652266b40175b9f81e57b6d2a1249f9f56))
* walk through PostGIS setup and NGINX city headers ([5370c2b](https://github.com/archoleat/nearby-city/commit/5370c2b968cf316774c1a7e58b8605e1b671fa9d))

## [1.0.1](https://github.com/archoleat/nearby-city/compare/v1.0.0...v1.0.1) (2026-12-29)

### Documentation

* refresh npm description and README badges ([e763a05](https://github.com/archoleat/nearby-city/commit/e763a05c202ea1f42699d81674d279adbc3f1780))
