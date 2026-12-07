// uTools preload: the plugin's `files` feature only hands over a file path, so
// expose a tiny Node bridge for reading it.
window.services = {
  readFileContent: (filePath) => {
    try {
      return require("fs").readFileSync(filePath, "utf-8");
    } catch {
      return "";
    }
  },
};
