ALTER TABLE public.event_segments
    ADD COLUMN IF NOT EXISTS type text;

CREATE TABLE IF NOT EXISTS public.service_templates (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    name character varying(255) NOT NULL,
    created_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.template_segments (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    template_id uuid NOT NULL REFERENCES public.service_templates(id) ON DELETE CASCADE,
    title character varying(255) NOT NULL,
    type text,
    duration_minutes integer NOT NULL,
    notes text,
    order_index integer NOT NULL
);

CREATE TABLE IF NOT EXISTS public.template_segment_teams (
    template_segment_id uuid NOT NULL REFERENCES public.template_segments(id) ON DELETE CASCADE,
    team public.user_role NOT NULL,
    PRIMARY KEY (template_segment_id, team)
);

CREATE INDEX IF NOT EXISTS idx_service_templates_organization_id
    ON public.service_templates (organization_id);

CREATE INDEX IF NOT EXISTS idx_template_segments_template_id
    ON public.template_segments (template_id);
