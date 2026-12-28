"use client";

import { Plus, X } from "lucide-react";
import type { TipoCliente, TipoDocumentoCliente } from "@/lib/clientes/types";
import type { UseClienteFormResult } from "../hooks/useClienteForm";
import {
  TIPOS_CLIENTE,
  TIPOS_DOCUMENTO,
  tipoDocumentoFijo,
} from "../utils/validacion";
import styles from "./clientes.module.css";

import { Select } from "@/components/ui/Select/Select";
interface ClienteFormFieldsProps {
  form: UseClienteFormResult;
  idPrefix: string;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <span className={styles.fieldError}>{message}</span>;
}

export function ClienteFormFields({ form, idPrefix }: ClienteFormFieldsProps) {
  const { values, fieldErrors, conContactos } = form;
  const docFijo = tipoDocumentoFijo(values.tipo);
  const esRuc = values.tipoDocumento === "RUC";
  const mostrarContactos = conContactos && values.tipo !== "PARTICULAR";
  const mostrarContactoDirecto = conContactos && values.tipo === "PARTICULAR";
  const erroresGenerales = Object.keys(fieldErrors).filter(
    (clave) => clave.startsWith("contactos") && !clave.includes("."),
  );

  return (
    <>
      <div className={styles.formGroup}>
        <label className={styles.formLabel} htmlFor={`${idPrefix}-tipo`}>
          Tipo de Cliente *
        </label>
        <Select
          id={`${idPrefix}-tipo`}
          className={styles.formSelect}
          value={values.tipo}
          onChange={(valor) => form.setTipo(valor as TipoCliente)}
        >
          {TIPOS_CLIENTE.map((tipo) => (
            <option key={tipo.value} value={tipo.value}>
              {tipo.label}
            </option>
          ))}
        </Select>
        <FieldError message={fieldErrors.tipo} />
      </div>

      <div className={styles.formGrid2}>
        <div className={styles.formGroup}>
          <label className={styles.formLabel} htmlFor={`${idPrefix}-numeroDocumento`}>
            {docFijo ? docFijo : "Tipo de Documento"} {values.tipo === "PARTICULAR" ? "(opcional)" : "*"}
          </label>
          {docFijo ? (
            <input
              id={`${idPrefix}-numeroDocumento`}
              className={styles.formInput}
              type="text"
              inputMode="numeric"
              maxLength={docFijo === "RUC" ? 11 : 8}
              placeholder={docFijo === "RUC" ? "11 dígitos" : "8 dígitos"}
              value={values.numeroDocumento}
              onChange={(e) =>
                form.setField("numeroDocumento", e.target.value.replace(/\D/g, ""))
              }
              required={values.tipo !== "PARTICULAR"}
            />
          ) : (
            <div className={styles.formGrid2}>
              <Select
                className={styles.formSelect}
                value={values.tipoDocumento}
                onChange={(valor) =>
                  form.setTipoDocumento(valor as TipoDocumentoCliente)
                }
              >
                {TIPOS_DOCUMENTO.map((tipo) => (
                  <option key={tipo.value} value={tipo.value}>
                    {tipo.label}
                  </option>
                ))}
              </Select>
              <input
                className={styles.formInput}
                type="text"
                inputMode="numeric"
                maxLength={esRuc ? 11 : 8}
                placeholder={esRuc ? "11 dígitos" : "8 dígitos"}
                value={values.numeroDocumento}
                onChange={(e) =>
                  form.setField("numeroDocumento", e.target.value.replace(/\D/g, ""))
                }
                required
              />
            </div>
          )}
          <FieldError message={fieldErrors.tipoDocumento} />
          <FieldError message={fieldErrors.numeroDocumento} />
        </div>

        <div className={styles.formGroup}>
          <label className={styles.formLabel} htmlFor={`${idPrefix}-nombreFacturacion`}>
            {esRuc ? "Razón Social" : "Nombre Completo"} *
          </label>
          <input
            id={`${idPrefix}-nombreFacturacion`}
            className={styles.formInput}
            type="text"
            placeholder={esRuc ? "Razón social" : "Nombre completo"}
            value={values.nombreFacturacion}
            onChange={(e) => form.setField("nombreFacturacion", e.target.value)}
            required
          />
          <FieldError message={fieldErrors.nombreFacturacion} />
        </div>
      </div>

      {esRuc && (
        <div className={styles.formGroup}>
          <label className={styles.formLabel} htmlFor={`${idPrefix}-nombreComercial`}>
            Nombre Comercial
          </label>
          <input
            id={`${idPrefix}-nombreComercial`}
            className={styles.formInput}
            type="text"
            placeholder="Nombre comercial (opcional)"
            value={values.nombreComercial}
            onChange={(e) => form.setField("nombreComercial", e.target.value)}
          />
          <FieldError message={fieldErrors.nombreComercial} />
        </div>
      )}

      {mostrarContactoDirecto && (
        <div className={styles.formGrid2}>
          <div className={styles.formGroup}>
            <label className={styles.formLabel} htmlFor={`${idPrefix}-telefono`}>
              Teléfono de Contacto
            </label>
            <input
              id={`${idPrefix}-telefono`}
              className={styles.formInput}
              type="tel"
              placeholder="987654321"
              value={values.telefono}
              onChange={(e) => form.setField("telefono", e.target.value)}
            />
            <FieldError message={fieldErrors.telefono} />
          </div>
          <div className={styles.formGroup}>
            <label className={styles.formLabel} htmlFor={`${idPrefix}-email`}>
              Correo de Contacto
            </label>
            <input
              id={`${idPrefix}-email`}
              className={styles.formInput}
              type="email"
              placeholder="cliente@email.com"
              value={values.email}
              onChange={(e) => form.setField("email", e.target.value)}
            />
            <FieldError message={fieldErrors.email} />
          </div>
        </div>
      )}

      <div className={styles.formGrid2}>
        <div className={styles.formGroup}>
          <label className={styles.formLabel} htmlFor={`${idPrefix}-direccion`}>
            Dirección
          </label>
          <input
            id={`${idPrefix}-direccion`}
            className={styles.formInput}
            type="text"
            value={values.direccion}
            onChange={(e) => form.setField("direccion", e.target.value)}
          />
        </div>
        <div className={styles.formGroup}>
          <label className={styles.formLabel} htmlFor={`${idPrefix}-distrito`}>
            Distrito
          </label>
          <input
            id={`${idPrefix}-distrito`}
            className={styles.formInput}
            type="text"
            value={values.distrito}
            onChange={(e) => form.setField("distrito", e.target.value)}
          />
        </div>
      </div>

      <div className={styles.formGrid2}>
        <div className={styles.formGroup}>
          <label className={styles.formLabel} htmlFor={`${idPrefix}-provincia`}>
            Provincia
          </label>
          <input
            id={`${idPrefix}-provincia`}
            className={styles.formInput}
            type="text"
            value={values.provincia}
            onChange={(e) => form.setField("provincia", e.target.value)}
          />
        </div>
        <div className={styles.formGroup}>
          <label className={styles.formLabel} htmlFor={`${idPrefix}-departamento`}>
            Departamento
          </label>
          <input
            id={`${idPrefix}-departamento`}
            className={styles.formInput}
            type="text"
            value={values.departamento}
            onChange={(e) => form.setField("departamento", e.target.value)}
          />
        </div>
      </div>

      <div className={styles.formGroup}>
        <label className={styles.formLabel} htmlFor={`${idPrefix}-observaciones`}>
          Observaciones
        </label>
        <textarea
          id={`${idPrefix}-observaciones`}
          className={styles.formTextarea}
          placeholder="Información adicional sobre el cliente..."
          value={values.observaciones}
          onChange={(e) => form.setField("observaciones", e.target.value)}
          rows={3}
        />
      </div>

      {mostrarContactos && (
        <div className={styles.contactosSection}>
          <div className={styles.contactosHeader}>
            <span className={styles.formLabel}>Contactos *</span>
            <button
              type="button"
              className={styles.btnAddContacto}
              onClick={form.addContacto}
            >
              <Plus size={14} /> Agregar contacto
            </button>
          </div>

          {erroresGenerales.map((clave) => (
            <FieldError key={clave} message={fieldErrors[clave]} />
          ))}

          {values.contactos.map((contacto, indice) => (
            <div key={contacto.localId} className={styles.contactoCard}>
              <div className={styles.contactoCardHeader}>
                <label className={styles.radioLabel}>
                  <input
                    type="radio"
                    name={`${idPrefix}-contacto-principal`}
                    checked={contacto.esPrincipal}
                    onChange={() => form.setContactoPrincipal(contacto.localId)}
                  />
                  Contacto principal
                </label>
                <button
                  type="button"
                  className={styles.btnRemoveContacto}
                  onClick={() => form.removeContacto(contacto.localId)}
                  disabled={values.contactos.length <= 1}
                  aria-label="Quitar contacto"
                  title="Quitar contacto"
                >
                  <X size={14} />
                </button>
              </div>

              <div className={styles.formGrid2}>
                <div className={styles.formGroup}>
                  <label
                    className={styles.formLabel}
                    htmlFor={`${idPrefix}-contacto-${indice}-nombre`}
                  >
                    Nombre Completo *
                  </label>
                  <input
                    id={`${idPrefix}-contacto-${indice}-nombre`}
                    className={styles.formInput}
                    type="text"
                    value={contacto.nombreCompleto}
                    onChange={(e) =>
                      form.updateContacto(contacto.localId, {
                        nombreCompleto: e.target.value,
                      })
                    }
                  />
                  <FieldError
                    message={fieldErrors[`contactos.${indice}.nombreCompleto`]}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label
                    className={styles.formLabel}
                    htmlFor={`${idPrefix}-contacto-${indice}-cargo`}
                  >
                    Cargo
                  </label>
                  <input
                    id={`${idPrefix}-contacto-${indice}-cargo`}
                    className={styles.formInput}
                    type="text"
                    value={contacto.cargo}
                    onChange={(e) =>
                      form.updateContacto(contacto.localId, { cargo: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className={styles.formGrid2}>
                <div className={styles.formGroup}>
                  <label
                    className={styles.formLabel}
                    htmlFor={`${idPrefix}-contacto-${indice}-telefono`}
                  >
                    Teléfono
                  </label>
                  <input
                    id={`${idPrefix}-contacto-${indice}-telefono`}
                    className={styles.formInput}
                    type="tel"
                    value={contacto.telefono}
                    onChange={(e) =>
                      form.updateContacto(contacto.localId, {
                        telefono: e.target.value,
                      })
                    }
                  />
                </div>
                <div className={styles.formGroup}>
                  <label
                    className={styles.formLabel}
                    htmlFor={`${idPrefix}-contacto-${indice}-email`}
                  >
                    Email
                  </label>
                  <input
                    id={`${idPrefix}-contacto-${indice}-email`}
                    className={styles.formInput}
                    type="email"
                    value={contacto.email}
                    onChange={(e) =>
                      form.updateContacto(contacto.localId, { email: e.target.value })
                    }
                  />
                  <FieldError message={fieldErrors[`contactos.${indice}.email`]} />
                </div>
              </div>

              <div className={styles.formGrid2}>
                <div className={styles.formGroup}>
                  <label
                    className={styles.formLabel}
                    htmlFor={`${idPrefix}-contacto-${indice}-tipoDocumento`}
                  >
                    Tipo de Documento
                  </label>
                  <Select
                    id={`${idPrefix}-contacto-${indice}-tipoDocumento`}
                    className={styles.formSelect}
                    value={contacto.tipoDocumento}
                    onChange={(valor) =>
                      form.updateContacto(contacto.localId, {
                        tipoDocumento: valor as TipoDocumentoCliente | "",
                        numeroDocumento: "",
                      })
                    }
                  >
                    <option value="">Sin documento</option>
                    {TIPOS_DOCUMENTO.map((tipo) => (
                      <option key={tipo.value} value={tipo.value}>
                        {tipo.label}
                      </option>
                    ))}
                  </Select>
                  <FieldError
                    message={fieldErrors[`contactos.${indice}.tipoDocumento`]}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label
                    className={styles.formLabel}
                    htmlFor={`${idPrefix}-contacto-${indice}-numeroDocumento`}
                  >
                    Número de Documento
                  </label>
                  <input
                    id={`${idPrefix}-contacto-${indice}-numeroDocumento`}
                    className={styles.formInput}
                    type="text"
                    inputMode="numeric"
                    maxLength={contacto.tipoDocumento === "RUC" ? 11 : 8}
                    placeholder={contacto.tipoDocumento ? "Número" : "Elige el tipo"}
                    value={contacto.numeroDocumento}
                    disabled={!contacto.tipoDocumento}
                    onChange={(e) =>
                      form.updateContacto(contacto.localId, {
                        numeroDocumento: e.target.value.replace(/\D/g, ""),
                      })
                    }
                  />
                  <FieldError
                    message={fieldErrors[`contactos.${indice}.numeroDocumento`]}
                  />
                </div>
              </div>

              <div className={styles.contactoFlags}>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={contacto.esRepresentanteLegal}
                    onChange={(e) =>
                      form.updateContacto(contacto.localId, {
                        esRepresentanteLegal: e.target.checked,
                      })
                    }
                  />
                  Representante legal
                </label>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={contacto.recibeComprobante}
                    onChange={(e) =>
                      form.updateContacto(contacto.localId, {
                        recibeComprobante: e.target.checked,
                      })
                    }
                  />
                  Recibe comprobante
                </label>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
