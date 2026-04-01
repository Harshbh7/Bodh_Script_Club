/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-ca84f546'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();

  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "logo.png",
    "revision": "acd787a38b696d8f6b77cd4e071de0c0"
  }, {
    "url": "logo.ico",
    "revision": "cba1bd5a5c8c74b4129026d76a48f436"
  }, {
    "url": "index.html",
    "revision": "ec558f7fb60447c7de9791e045a70498"
  }, {
    "url": "JoinNow.png",
    "revision": "348c5bbf58eccd3d1ecee5e83a6b5962"
  }, {
    "url": "assets/workbox-window.prod.es5.CLYUWRvB.js",
    "revision": null
  }, {
    "url": "assets/vendor.PkdSrrgd.js",
    "revision": null
  }, {
    "url": "assets/ui.D9zJJi6w.js",
    "revision": null
  }, {
    "url": "assets/index.es.CbQnGsOM.js",
    "revision": null
  }, {
    "url": "assets/index.DI8qFj4G.js",
    "revision": null
  }, {
    "url": "assets/index.CzkctRdS.css",
    "revision": null
  }, {
    "url": "assets/imageUpload.DKGmK-D5.js",
    "revision": null
  }, {
    "url": "assets/html2canvas.esm.BPY6V10C.js",
    "revision": null
  }, {
    "url": "assets/gsap.DdPmJgzX.js",
    "revision": null
  }, {
    "url": "logo.png",
    "revision": "acd787a38b696d8f6b77cd4e071de0c0"
  }, {
    "url": "manifest.webmanifest",
    "revision": "393108df0c9a396bef8224213cb8df5e"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
