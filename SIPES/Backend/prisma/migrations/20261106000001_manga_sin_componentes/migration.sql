ALTER TABLE "TipoProducto" DROP CONSTRAINT tipo_producto_al_menos_un_componente;

ALTER TABLE "TipoProducto"
  ADD CONSTRAINT tipo_producto_al_menos_un_componente CHECK (
    "cantidadCamisetas" + "cantidadShorts" + "cantidadParesMedias" + "cantidadFaldas" > 0
    OR "codigo" = 'MANGA_SOL'
  );
