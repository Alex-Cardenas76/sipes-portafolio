export interface DatosListaMinima {
  publicar: (ruta: string, cuerpo: object) => Promise<{ id: string }>;
  grupoId: string;
  disenoId: string;
  tallaId: string;
  atributoTelaId: string;
  valorTelaAlternativaId: string;
  prendasPorTela: number;
}

export async function completarMinimoPorTela(datos: DatosListaMinima) {
  const { publicar, grupoId, disenoId, tallaId, atributoTelaId, valorTelaAlternativaId, prendasPorTela } = datos;
  for (let indice = 0; indice < prendasPorTela; indice++) {
    for (const conTelaAlternativa of [false, true]) {
      const participante = await publicar(`/api/grupos/${grupoId}/participantes`, { nombrePersona: `Relleno ${conTelaAlternativa ? 'B' : 'A'} ${indice}` });
      const prenda = await publicar('/api/prendas', {
        grupoId,
        participanteId: participante.id,
        tallaId,
        numero: `${conTelaAlternativa ? 'B' : 'A'}${indice}`,
        nombreEnPrenda: 'RELLENO',
        disenoId,
      });
      if (conTelaAlternativa) {
        await publicar('/api/excepciones-prenda', { prendaId: prenda.id, atributoId: atributoTelaId, valorAtributoId: valorTelaAlternativaId, motivo: 'Relleno del mínimo por tela' });
      }
    }
  }
}
