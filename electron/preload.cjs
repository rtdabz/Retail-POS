const { contextBridge } = require('electron');

// Only the register window gets this flag. Browsers can use the same server.
contextBridge.exposeInMainWorld('retailPosDesktop', true);
