// The PIN is a fixture of the development database, not a credential of the repository: the
// CI reads it from the secret `LUMEN_SEED_PIN` (or the older `LUMEN_SEED_PASSWORD`) and the local
// environment from the `.env` that the Playwright config loads. The names can stay in the code.

function seedPin(): string {
  const pin = process.env.LUMEN_SEED_PIN ?? process.env.LUMEN_SEED_PASSWORD;
  if (!pin) {
    throw new Error(
      "Falta LUMEN_SEED_PIN: el PIN de las cuentas semilla no está en el entorno. " +
        "En el CI es el secreto del repositorio; en local, el .env del frontend.",
    );
  }
  return pin;
}

/** The code of the platform: the team enters with it, not with the code of a school. */
function platformCode(): string {
  return process.env.PLATFORM_ACCESS_CODE ?? "000000";
}

export const TEAM = {
  username: "super",
  code: platformCode(),
  pin: seedPin(),
};

export const SCHOOL_ADMIN = {
  username: "ana.restrepo",
  code: "485213",
  pin: seedPin(),
};

/** The PIN of the seeded accounts, for the tests that need it alone. */
export const SEED_PIN = seedPin();
