/* Public game configuration. No keys or secrets belong here.
 * The build and source server derive ruleset from the packaged engine.
 * An empty API base uses the web origin; native packages need an HTTPS base. */
window.LumiConfig = Object.freeze({
  "rankingApiBase": "https://ewtuueaaevsmtrrcpeee.supabase.co/functions/v1/veggiepang-ranking",
  "rankingTimeout": 6000,
  "duelsEnabled": false,
  "ruleset": "lumi-f77b38bcf45aad26a7dc69b4",
  "campaignRuleset": "lumi-938a24807368aa4bbfe505e9",
  "competitionRuleset": "lumi-7f66c88e506feffc35f5dc34",
  "competitionLegacyRuleset": "lumi-49a42344390c36259b7cbd50",
  "competitionPreviousRuleset": "lumi-39a69ae976670de263f34161",
  "competitionRulesets": [
    "lumi-7f66c88e506feffc35f5dc34",
    "lumi-8b9f4e6ab1651d219f1ca13f",
    "lumi-39a69ae976670de263f34161",
    "lumi-49a42344390c36259b7cbd50"
  ],
  "duelRuleset": "duel-e59b7bf1cbeb8b712b5fde8d"
});
