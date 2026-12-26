// L'entrée du jeu sur Vercel. La base Redis branchée au projet donne son adresse et son mot de passe dans l'environnement.
import { createApi } from '../src/api.js';
import { redisStore } from '../src/rangement.js';

// Vercel peut ajouter un préfixe au nom : on cherche la fin
const name = Object.keys(process.env).find(k => /(?:KV_REST_API|REDIS_REST)_URL$/.test(k));
const api = name && createApi(redisStore(process.env[name], process.env[name.replace(/URL$/, 'TOKEN')]));
// une base est là, mais sans l'interface web d'Upstash : ce n'est pas le bon type
const other = Object.values(process.env).some(v => /^rediss?:\/\//.test(v));

export default {
  fetch: request => api ? api(request) : Response.json({ erreur: other ? 'La base branchée n\'est pas une base Upstash Redis.' : 'La base de données n\'est pas encore branchée.' }, { status: 503 })
};
