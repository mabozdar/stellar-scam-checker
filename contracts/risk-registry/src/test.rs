use super::*;
use soroban_sdk::{testutils::Address as _, Env};

#[test]
fn records_and_reads_reports() {
    let env = Env::default();
    env.mock_all_auths();
    let id = env.register(RiskRegistry, ());
    let client = RiskRegistryClient::new(&env, &id);
    let reporter = Address::generate(&env);
    let code = String::from_str(&env, "USDC");
    let issuer = String::from_str(&env, "GD3Y7TKWICNREFMFXFJUZWJANDXDUWDZO24T6B2DO4EWF4XNY3JOKHCV");

    let r1 = client.submit_report(&reporter, &code, &issuer, &String::from_str(&env, "testnet"), &100, &String::from_str(&env, "High"));
    assert_eq!(r1, 1);
    assert_eq!(client.report_count(), 1);
    let latest = client.latest_report(&code, &issuer).unwrap();
    assert_eq!(latest.score, 100);
    assert_eq!(latest.reporter, reporter);
    assert_eq!(client.reports_for_asset(&code, &issuer).len(), 1);
}

#[test]
#[should_panic(expected = "score must be between 0 and 100")]
fn rejects_score_above_100() {
    let env = Env::default();
    env.mock_all_auths();
    let id = env.register(RiskRegistry, ());
    let client = RiskRegistryClient::new(&env, &id);
    let reporter = Address::generate(&env);
    client.submit_report(&reporter, &String::from_str(&env, "X"), &String::from_str(&env, "G"), &String::from_str(&env, "testnet"), &101, &String::from_str(&env, "High"));
}
