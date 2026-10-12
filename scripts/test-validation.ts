// Prueba de la capa de validacion en aislamiento (sin HTTP ni Next).
import { profileFormSchema, fieldErrors, phoneSchema, birthDateSchema } from "../src/lib/validation";

let pass = 0, fail = 0;
function check(label: string, cond: boolean, detail = "") {
  if (cond) { pass++; console.log(`  OK   ${label}`); }
  else { fail++; console.log(`  FALLO ${label} ${detail}`); }
}

console.log("=== Validacion: campos obligatorios ===");
check("nombre vacio se rechaza",
  !profileFormSchema.safeParse({ fullName: "", chronicConditions:[], medications:[], allergies:[], emergencyContacts:[] }).success);
check("nombre solo espacios se rechaza",
  !profileFormSchema.safeParse({ fullName: "   ", chronicConditions:[], medications:[], allergies:[], emergencyContacts:[] }).success);
check("nombre ausente se rechaza",
  !profileFormSchema.safeParse({ chronicConditions:[], medications:[], allergies:[], emergencyContacts:[] }).success);

console.log("\n=== Validacion: medicamento sin dosis (informacion incompleta) ===");
const sinDosis = profileFormSchema.safeParse({
  fullName:"Prueba", chronicConditions:[], allergies:[], emergencyContacts:[],
  medications:[{ name:"Metformina", dose:"" }],
});
check("se rechaza", !sinDosis.success);
check("error apunta a la dosis", !sinDosis.success && JSON.stringify(fieldErrors(sinDosis.error)).includes("dosis"));

console.log("\n=== Validacion: grupo sanguineo ===");
const bloodOk = profileFormSchema.safeParse({ fullName:"P", bloodType:"O_POSITIVO", chronicConditions:[], medications:[], allergies:[], emergencyContacts:[] });
check("valor valido se acepta", bloodOk.success);
check("se normaliza tal cual", bloodOk.success && bloodOk.data.bloodType === "O_POSITIVO");
const bloodBad = profileFormSchema.safeParse({ fullName:"P", bloodType:"CERO_POSITIVO", chronicConditions:[], medications:[], allergies:[], emergencyContacts:[] });
check("valor inventado se rechaza", !bloodBad.success);
const bloodEmpty = profileFormSchema.safeParse({ fullName:"P", bloodType:"", chronicConditions:[], medications:[], allergies:[], emergencyContacts:[] });
check("vacio -> null (No registrado)", bloodEmpty.success && bloodEmpty.data.bloodType === null);

console.log("\n=== Validacion: NO hay valores por defecto clinicos ===");
const minimo = profileFormSchema.safeParse({ fullName:"Solo Nombre" });
check("esquema minimo valido", minimo.success);
if (minimo.success) {
  check("bloodType queda null, no inventado", minimo.data.bloodType === null, `-> ${minimo.data.bloodType}`);
  check("birthDate queda null", minimo.data.birthDate === null);
  check("emergencyNotes queda null", minimo.data.emergencyNotes === null);
  check("listas quedan vacias", minimo.data.chronicConditions.length===0 && minimo.data.medications.length===0 && minimo.data.allergies.length===0);
  check("isActive por defecto true", minimo.data.isActive === true);
}

console.log("\n=== Validacion: telefonos ===");
check("+52 55 1234 5678 valido", phoneSchema.safeParse("+52 55 1234 5678").success);
check("(55) 1234-5678 valido", phoneSchema.safeParse("(55) 1234-5678").success);
check("12345 (pocos digitos) rechazado", !phoneSchema.safeParse("12345").success);
check("letras rechazadas", !phoneSchema.safeParse("llamar a mama").success);

console.log("\n=== Validacion: fecha de nacimiento ===");
check("1992-11-05 valida", birthDateSchema.safeParse("1992-11-05").success);
check("fecha futura rechazada", !birthDateSchema.safeParse("2099-01-01").success);
check("30 de febrero rechazado", !birthDateSchema.safeParse("2025-02-30").success);
check("formato incorrecto rechazado", !birthDateSchema.safeParse("05/11/1992").success);
check("vacia -> null", (()=>{const r=birthDateSchema.safeParse("");return r.success&&r.data===null})());
check("ausente -> null", (()=>{const r=birthDateSchema.safeParse(undefined);return r.success&&r.data===null})());

console.log("\n=== Validacion: severidad de alergia ===");
const sevBad = profileFormSchema.safeParse({ fullName:"P", chronicConditions:[], medications:[], emergencyContacts:[], allergies:[{substance:"Penicilina", severity:"MORTAL"}] });
check("severidad inventada rechazada", !sevBad.success);
const sevOk = profileFormSchema.safeParse({ fullName:"P", chronicConditions:[], medications:[], emergencyContacts:[], allergies:[{substance:"Penicilina", severity:"MUY_GRAVE"}] });
check("severidad valida aceptada", sevOk.success);
const sevEmpty = profileFormSchema.safeParse({ fullName:"P", chronicConditions:[], medications:[], emergencyContacts:[], allergies:[{substance:"Penicilina", severity:""}] });
check("severidad vacia -> null", sevEmpty.success && sevEmpty.data.allergies[0].severity === null);

console.log(`\n=== RESULTADO: ${pass} correctas, ${fail} fallidas ===`);
if (fail > 0) process.exit(1);
