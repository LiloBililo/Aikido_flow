CREATE TABLE "user_movement_orders" (
	"user_id" integer NOT NULL,
	"movement_id" integer NOT NULL,
	"order" integer NOT NULL,
	CONSTRAINT "user_movement_orders_user_id_movement_id_pk" PRIMARY KEY("user_id","movement_id")
);
--> statement-breakpoint
ALTER TABLE "user_movement_orders" ADD CONSTRAINT "user_movement_orders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_movement_orders" ADD CONSTRAINT "user_movement_orders_movement_id_movements_id_fk" FOREIGN KEY ("movement_id") REFERENCES "public"."movements"("id") ON DELETE cascade ON UPDATE no action;