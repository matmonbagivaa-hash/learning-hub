# learning-hub

A home page for the learning apps, one entrance per class.

- `site/data.js`: the tests (date, material) and their apps. `site/apps/`: single-file apps.
- `site/admin.html`: score table, adding videos, images and links, editing tests.
- `netlify/`: the server. It is off until `CLASS_CODE` and `ADMIN_PASSWORD` are set in Netlify
  (Environment variables); until then children play as guests and nothing leaves their device.
- Test: `node --test test/hub.test.js`.
