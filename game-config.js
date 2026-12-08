/* Public game configuration. No keys or secrets belong here.
 * The build and source server derive ruleset from the packaged engine.
 * An empty API base uses the web origin; native packages need an HTTPS base. */
window.LumiConfig = Object.freeze({
  "rankingApiBase": "https://ewtuueaaevsmtrrcpeee.supabase.co/functions/v1/veggiepang-ranking",
  "rankingTimeout": 6000,
  "ruleset": "lumi-f77b38bcf45aad26a7dc69b4",
  "campaignRuleset": "lumi-938a24807368aa4bbfe505e9",
  "competitionRuleset": "lumi-39a69ae976670de263f34161",
  "competitionLegacyRuleset": "lumi-49a42344390c36259b7cbd50",
  "competitionRulesets": [
    "lumi-39a69ae976670de263f34161",
    "lumi-49a42344390c36259b7cbd50"
  ],
  "duelRuleset": "duel-e59b7bf1cbeb8b712b5fde8d"
});
