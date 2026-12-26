const path=require('path');
const {getDefaultConfig}=require('expo/metro-config');

// The app reads the website's own pure functions (filters, dates, sports, prices) from
// ../lib, so both follow the same rules. They import nothing outside that folder.
const config=getDefaultConfig(__dirname);
config.watchFolders=[...(config.watchFolders||[]),path.resolve(__dirname,'../lib')];
config.resolver.nodeModulesPaths=[path.resolve(__dirname,'node_modules')];
module.exports=config;
