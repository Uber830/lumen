// The accounts of the seed. The password is a fixture of the development
// database, not a credential of the repository: the CI reads it from the
// secret `LUMEN_SEED_PASSWORD` and the local environment from the `.env`
// that the Playwright config loads. The names can stay in the code.

/** The password of the seeded accounts. */
function seedPassword(): string {
  const password = process.env.LUMEN_SEED_PASSWORD;
  if (!password) {
    throw new Error(
      "Falta LUMEN_SEED_PASSWORD: la contraseña de las cuentas semilla no está en el entorno. " +
        "En el CI es el secreto del repositorio; en local, el .env del frontend.",
    );
  }
  return password;
}

/** The team of the platform. */
export const TEAM = {
  email: "super@lumen.co",
  password: seedPassword(),
};

/** The administrator of the school of the demo. */
export const SCHOOL_ADMIN = {
  email: "ana.restrepo@sagcor.edu.co",
  password: seedPassword(),
};

/** The password of the seeded accounts, for the tests that need it alone. */
export const SEED_LOGIN = seedPassword();
