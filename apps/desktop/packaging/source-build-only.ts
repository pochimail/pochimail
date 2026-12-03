/** cmake-js builds llama.cpp from source and the app never does (getLlama runs with build: "never"), so it and the packages only it pulls in stay out of app.asar. */
export const sourceBuildOnly = [
  "cmake-js",
  "tar",
  "@isaacs/fs-minipass",
  "chownr",
  "minipass",
  "minizlib",
  "yallist",
  "rc",
  "deep-extend",
  "ini",
  "minimist",
  "strip-json-comments",
  "url-join",
  "node-api-headers",
];
