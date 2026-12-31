#![no_std]
//! Stellar Asset Scam Checker - on-chain risk report registry.
//! Anyone can record the risk score that the checker computed for a Stellar asset.
//! Reports are self-reported attestations by the reporter; the contract stores them, it does not verify them.
//! Author: Crypto Man MAB
use soroban_sdk::{contract, contractimpl, contracttype, symbol_short, Address, Env, String, Symbol, Vec};

#[contracttype]
#[derive(Clone, Debug, Eq,
