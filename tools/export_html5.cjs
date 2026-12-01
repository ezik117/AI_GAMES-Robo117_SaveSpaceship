// Minimal filesystem bridge for GDevelop's native desktop HTML5 exporter.
const fs = require('node:fs');
const path = require('node:path');
const [temp, runtime, output, projectFile] = process.argv.slice(2);
const mkdir = (folder) => fs.mkdirSync(folder,{recursive:true});

async function exportWeb() {
  const load = require(path.join(temp,'libGD.js'));
  const gd = await load({wasmBinary:fs.readFileSync(path.join(temp,'libGD.wasm'))});
  gd.ProjectHelper.initializePlatforms();
  const project = new gd.Project();
  project.setProjectFile(projectFile);
  project.unserializeFrom(gd.Serializer.fromJSON(fs.readFileSync(projectFile,'utf8')));
  const files = new gd.AbstractFileSystemJS();
  const code = path.join(temp,'code');
  const runtimeDir = path.join(runtime,'Runtime');
  function report(operation) {
    try { operation(); return true; }
    catch (error) { console.error(error.message); return false; }
  }
  Object.assign(files, {
    mkDir(folder) { return report(() => mkdir(folder)); },
    dirExists(folder) { return fs.statSync(folder,{throwIfNoEntry:false})?.isDirectory() || false; },
    clearDir(folder) {
      const name = path.resolve(folder);
      if (name !== output && name !== code) return false;
      return report(() => fs.rmSync(name,{force:true,recursive:true}));
    },
    getTempDir: () => temp,
    fileNameFrom: path.basename,
    dirNameFrom: path.dirname,
    isAbsolute: path.isAbsolute,
    makeAbsolute: (file,base) => path.resolve(base,file),
    makeRelative: (file,base) => path.relative(base,file),
    copyFile(from,to) {
      return report(() => { mkdir(path.dirname(to)); fs.copyFileSync(from,to); });
    },
    writeToFile(file,contents) {
      return report(() => { mkdir(path.dirname(file)); fs.writeFileSync(file,contents); });
    },
    readFile(file) {
      try { return fs.readFileSync(file,'utf8'); }
      catch (error) { console.error(error.message); return ''; }
    },
    readDir(folder, extension) {
      const result = new gd.VectorString();
      if (fs.existsSync(folder)) {
        for (const name of fs.readdirSync(folder)) {
          if (name.toLowerCase().endsWith(extension.toLowerCase())) result.push_back(path.join(folder,name));
        }
      }
      return result;
    },
    fileExists: fs.existsSync
  });
  if (!files.dirExists(runtimeDir)) throw new Error('GDJS Runtime is missing.');
  if (!files.clearDir(output) || !files.clearDir(code)) throw new Error('Cannot prepare export directories.');
  mkdir(output);
  mkdir(code);
  const exporter = new gd.Exporter(files,runtime);
  exporter.setCodeOutputDirectory(code);
  const options = new gd.ExportOptions(project,output);
  if (!exporter.exportWholePixiProject(options)) throw new Error(exporter.getLastError());
}

exportWeb().catch((error) => { console.error(error); process.exitCode=1; });
