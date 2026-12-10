-- =========================================================================
-- Un colegio no se suspende.
-- -------------------------------------------------------------------------
-- El equipo de la plataforma registra el colegio y le asigna el plan:
-- eso es todo lo que puede hacer con el. El estado "suspended" sale del
-- modelo, de modo que ningun endpoint puede dejar un colegio en el.
--
-- Los colegios que estaban suspendidos vuelven a estar activos.
--
-- El tipo de Postgres conserva el valor: la version de Postgres que
-- usa el proyecto no puede quitar un valor de un enum, y el backend
-- ya no lo escribe nunca.
-- =========================================================================

update public.schools set status = 'active' where status = 'suspended';
