// Marca cada navegação; a anterior fica inválida e não pinta mais a tela.
export function latest() {
  let current = 0;
  return () => {
    const mine = ++current;
    return () => mine === current;
  };
}
