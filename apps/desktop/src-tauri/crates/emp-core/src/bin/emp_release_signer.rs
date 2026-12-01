use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use ed25519_dalek::{SigningKey, VerifyingKey};
use emp_core::paths::sha256_file;
use emp_core::updates::{
    build_signed_offline_package, sign_release_manifest_with_seed, UnsignedReleaseManifest,
};
use rand::rngs::OsRng;
use rand::RngCore;
use std::env;
use std::fs;
use std::path::PathBuf;
use std::process;

fn print_usage() {
    eprintln!(
        "EMP Isolated Release Signer (ADM-003)\n\
         Usage:\n\
           emp_release_signer keygen\n\
           emp_release_signer sign --seed-b64 <32B-B64> --key-id <id> --version <ver> --channel <stable|beta> --artifact <file> --download-url <url> --min-schema <n> --notes <md> --out <manifest.json>\n\
           emp_release_signer bundle --manifest <signed.json> --artifact <file> --out <emp-version.emp-upd>"
    );
}

fn arg_val(args: &[String], flag: &str) -> Option<String> {
    args.windows(2)
        .find(|w| w[0] == flag)
        .map(|w| w[1].clone())
}

fn main() {
    let args: Vec<String> = env::args().collect();
    if args.len() < 2 {
        print_usage();
        process::exit(1);
    }

    match args[1].as_str() {
        "keygen" => {
            let mut seed = [0u8; 32];
            OsRng.fill_bytes(&mut seed);
            let sk = SigningKey::from_bytes(&seed);
            let vk: VerifyingKey = sk.verifying_key();
            println!("PRIVATE_SEED_B64={}", B64.encode(seed));
            println!("PUBLIC_KEY_B64={}", B64.encode(vk.to_bytes()));
        }
        "sign" => {
            let seed_b64 = arg_val(&args, "--seed-b64")
                .or_else(|| env::var("EMP_RELEASE_SIGNING_SEED_B64").ok())
                .unwrap_or_else(|| {
                    eprintln!("Missing --seed-b64 or EMP_RELEASE_SIGNING_SEED_B64");
                    process::exit(1);
                });
            let seed_raw = B64.decode(seed_b64.trim()).expect("invalid base64 seed");
            let seed: [u8; 32] = seed_raw.try_into().expect("seed must decode to 32 bytes");

            let key_id = arg_val(&args, "--key-id").expect("missing --key-id");
            let version = arg_val(&args, "--version").expect("missing --version");
            let channel = arg_val(&args, "--channel").unwrap_or_else(|| "stable".into());
            let artifact = PathBuf::from(arg_val(&args, "--artifact").expect("missing --artifact"));
            let download_url = arg_val(&args, "--download-url").expect("missing --download-url");
            let min_schema: u32 = arg_val(&args, "--min-schema")
                .unwrap_or_else(|| "1".into())
                .parse()
                .expect("invalid --min-schema");
            let notes = arg_val(&args, "--notes").unwrap_or_default();
            let out_path = PathBuf::from(arg_val(&args, "--out").expect("missing --out"));

            let sha256 = sha256_file(&artifact).expect("failed to hash artifact");
            let size_bytes = fs::metadata(&artifact).expect("artifact stat failed").len();
            let published_at = chrono::Utc::now().format("%Y-%m-%dT%H:%M:%SZ").to_string();

            let unsigned = UnsignedReleaseManifest {
                version,
                channel,
                platform: "windows-x86_64".into(),
                min_os: "Windows 10 1809".into(),
                min_schema_version: min_schema,
                download_url,
                sha256,
                size_bytes,
                release_notes_md: notes,
                published_at,
                key_id,
            };
            let signed = sign_release_manifest_with_seed(&unsigned, &seed).expect("signing failed");
            fs::write(&out_path, serde_json::to_string_pretty(&signed).unwrap())
                .expect("failed writing manifest");
            println!("Wrote signed manifest to {}", out_path.display());
        }
        "bundle" => {
            let manifest_path =
                PathBuf::from(arg_val(&args, "--manifest").expect("missing --manifest"));
            let artifact = PathBuf::from(arg_val(&args, "--artifact").expect("missing --artifact"));
            let out_path = PathBuf::from(arg_val(&args, "--out").expect("missing --out"));
            let manifest_bytes = fs::read(&manifest_path).expect("failed reading manifest");
            let manifest = serde_json::from_slice(&manifest_bytes).expect("invalid manifest json");
            let payload_bytes = fs::read(&artifact).expect("failed reading artifact");
            let file_name = artifact
                .file_name()
                .and_then(|s| s.to_str())
                .expect("invalid artifact filename");

            build_signed_offline_package(&manifest, file_name, &payload_bytes, &out_path)
                .expect("failed building .emp-upd bundle");
            println!("Built signed offline bundle at {}", out_path.display());
        }
        _ => {
            print_usage();
            process::exit(1);
        }
    }
}
