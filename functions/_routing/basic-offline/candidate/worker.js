// Deliberately inert scaffold. No cron, bindings, OAuth callback or public intake is installed.
export default {
  async fetch(){return new Response('Enquiry routing implementation is on hold.',{status:503,headers:{'Cache-Control':'no-store'}});},
  async scheduled(){return {state:'on_hold'};}
};
