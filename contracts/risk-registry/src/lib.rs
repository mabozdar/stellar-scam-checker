#![no_std]
//! Stellar Asset Scam Checker - on-chain risk report registry.
//! Anyone can record the risk score that the checker computed for a Stellar asset.
//! Reports are self-reported attestations by the reporter; the contract stores them, it does not verify them.
//! Author: Crypto Man MAB
use soroban_sdk::{contract, contractimpl, contracttype, symbol_short, Address, Env, String, Symbol, Vec};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Report {
    pub id: u32,
    pub reporter: Address,
    pub asset_code: String,
    pub issuer: String,
    pub network: String,
    pub score: u32,
    pub verdict: String,
    pub ledger: u32,
    pub timestamp: u64,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Count,
    Report(u32),
    ByAsset(String, String),
}

const DAY_LEDGERS: u32 = 17280;
const TTL: u32 = 90 * DAY_LEDGERS;

#[contract]
pub struct RiskRegistry;

#[contractimpl]
impl RiskRegistry {
    /// Record a risk report (score 0-100). Returns the new report id.
    pub fn submit_report(
        env: Env,
        reporter: Address,
        asset_code: String,
        issuer: String,
        network: String,
        score: u32,
        verdict: String,
    ) -> u32 {
        reporter.require_auth();
        if score > 100 {
            panic!("score must be between 0 and 100");
        }
        let id: u32 = env.storage().instance().get(&DataKey::Count).unwrap_or(0) + 1;
        let report = Report {
            id,
            reporter,
            asset_code: asset_code.clone(),
            issuer: issuer.clone(),
            network,
            score,
            verdict,
            ledger: env.ledger().sequence(),
            timestamp: env.ledger().timestamp(),
        };
        env.storage().persistent().set(&DataKey::Report(id), &report);
        env.storage().persistent().extend_ttl(&DataKey::Report(id), TTL, TTL);

        let key = DataKey::ByAsset(asset_code.clone(), issuer.clone());
        let mut ids: Vec<u32> = env.storage().persistent().get(&key).unwrap_or(Vec::new(&env));
        ids.push_back(id);
        env.storage().persistent().set(&key, &ids);
        env.storage().persistent().extend_ttl(&key, TTL, TTL);

        env.storage().instance().set(&DataKey::Count, &id);
        env.storage().instance().extend_ttl(TTL, TTL);

        env.events().publish((symbol_short!("report"), asset_code), (id, score));
        id
    }

    /// Total number of reports recorded.
    pub fn report_count(env: Env) -> u32 {
        env.storage().instance().get(&DataKey::Count).unwrap_or(0)
    }

    /// Fetch one report by id.
    pub fn get_report(env: Env, id: u32) -> Option<Report> {
        env.storage().persistent().get(&DataKey::Report(id))
    }

    /// Ids of all reports recorded for an asset (code + issuer).
    pub fn reports_for_asset(env: Env, asset_code: String, issuer: String) -> Vec<u32> {
        env.storage()
            .persistent()
            .get(&DataKey::ByAsset(asset_code, issuer))
            .unwrap_or(Vec::new(&env))
    }

    /// Most recent report recorded for an asset, if any.
    pub fn latest_report(env: Env, asset_code: String, issuer: String) -> Option<Report> {
        let ids = Self::reports_for_asset(env.clone(), asset_code, issuer);
        let last = ids.last()?;
        env.storage().persistent().get(&DataKey::Report(last))
    }

    pub fn version(_env: Env) -> Symbol {
        symbol_short!("v1")
    }
}

#[cfg(test)]
mod test;
