import requests
from django.core.management.base import BaseCommand
from api.models import University

class Command(BaseCommand):
    help = 'Syncs universities from EDBO Registry'

    def handle(self, *args, **options):
        # ut=1: Higher Education, ut=2: Vocational/Other
        # We'll fetch both to cover all bases.
        university_types = [1, 2]
        
        total_created = 0
        total_updated = 0

        for ut in university_types:
            url = f"https://registry.edbo.gov.ua/api/universities/?ut={ut}&exp=json"
            try:
                self.stdout.write(f"Fetching data from EDBO (ut={ut})...")
                response = requests.get(url, timeout=60)
                response.raise_for_status()
                data = response.json()
                
                self.stdout.write(f"Fetched {len(data)} records for ut={ut}. Updating database...")
                
                for item in data:
                    # EDBO fields: university_id, university_name, university_name_en, university_short_name, region_name
                    # Parse ID carefully
                    try:
                        edbo_id = int(item.get('university_id'))
                    except (ValueError, TypeError):
                        continue

                    name = item.get('university_name')
                    name_en = item.get('university_name_en')
                    short_name = item.get('university_short_name')
                    region = item.get('region_name')
                    
                    # Extract city from KATOTTG name
                    raw_city = item.get('katottg_name_u')
                    city = raw_city
                    if raw_city:
                        # Clean common prefixes
                        for prefix in ['м. ', 'с. ', 'смт. ']:
                            if raw_city.startswith(prefix):
                                city = raw_city[len(prefix):]
                                break
                    
                    obj, created = University.objects.update_or_create(
                        edbo_id=edbo_id,
                        defaults={
                            'name': name,
                            'name_en': name_en,
                            'short_name': short_name,
                            'region': region,
                            'city': city
                        }
                    )
                    if created:
                        total_created += 1
                    else:
                        total_updated += 1
            
            except Exception as e:
                self.stdout.write(self.style.ERROR(f"Error fetching ut={ut}: {e}"))
        
        self.stdout.write(self.style.SUCCESS(f"Sync Complete! Created: {total_created}, Updated: {total_updated}"))
