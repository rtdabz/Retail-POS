import { createRegisterServer } from './register-server.mjs';

const server = createRegisterServer();
server.listen(Number(process.env.PORT || 5173),'localhost',() =>
  console.log('Register ready at http://localhost:' + server.address().port + '/#/login'));
